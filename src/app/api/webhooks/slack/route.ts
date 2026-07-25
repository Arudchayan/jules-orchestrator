import { NextRequest, NextResponse } from "next/server";

import { env } from "@/env";
import prisma from "@/lib/db";
import { getClientIp, checkRateLimit, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import {
  handleIntegrationIngress,
  type IntegrationIngressPrisma,
} from "@/modules/integrations/handle-ingress";
import { verifySlackSignature } from "@/modules/integrations/verify-slack";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSlackBody(rawBody: string, contentType: string | null): Record<string, unknown> | null {
  if (contentType?.includes("application/x-www-form-urlencoded")) {
    const params = new URLSearchParams(rawBody);
    const payload = params.get("payload");
    if (payload) {
      const parsedPayload: unknown = JSON.parse(payload);
      return isRecord(parsedPayload) ? parsedPayload : null;
    }

    return Object.fromEntries(params.entries());
  }

  const parsed: unknown = JSON.parse(rawBody);
  return isRecord(parsed) ? parsed : null;
}

function slackEventType(payload: Record<string, unknown>): string {
  const type = typeof payload.type === "string" ? payload.type : "unknown";
  const event = payload.event;
  if (isRecord(event) && typeof event.type === "string") return `${type}.${event.type}`;
  if (typeof payload.command === "string") return `slash_command.${payload.command.replace(/^\//, "")}`;
  return type;
}

function integrationIdFrom(request: NextRequest): string | undefined {
  return request.headers.get("x-jules-integration-id") ?? request.nextUrl.searchParams.get("integrationId") ?? undefined;
}

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(`webhooks:slack:${getClientIp(request)}`, RATE_LIMITS.webhook);
  const headers = rateLimitHeaders(rateLimit);
  if (!rateLimit.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers });
  }

  const rawBody = await request.text();
  const verified = verifySlackSignature({
    rawBody,
    signingSecret: env.SLACK_SIGNING_SECRET,
    signature: request.headers.get("x-slack-signature"),
    timestamp: request.headers.get("x-slack-request-timestamp"),
  });

  if (!verified) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  }

  let payload: Record<string, unknown> | null;
  try {
    payload = parseSlackBody(rawBody, request.headers.get("content-type"));
  } catch (error) {
    logger.warn({ err: error }, "Invalid Slack webhook payload");
    return NextResponse.json({ error: "Invalid payload" }, { status: 400, headers });
  }

  if (!payload) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400, headers });
  }

  if (payload.type === "url_verification" && typeof payload.challenge === "string") {
    return new Response(payload.challenge, {
      status: 200,
      headers: { ...headers, "Content-Type": "text/plain" },
    });
  }

  const result = await handleIntegrationIngress({
    prisma: prisma as unknown as IntegrationIngressPrisma,
    provider: "slack",
    eventType: slackEventType(payload),
    payload,
    integrationId: integrationIdFrom(request),
    appUrl: env.NEXT_PUBLIC_APP_URL,
  });

  if (result.persisted === "none") {
    logger.warn({ error: result.error }, "Slack webhook ingress was not persisted");
  }

  return NextResponse.json(
    { ok: true, ...(result.deepLink ? { deepLink: result.deepLink } : {}) },
    { headers },
  );
}
