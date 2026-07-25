import { NextRequest, NextResponse } from "next/server";

import { env } from "@/env";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { getClientIp, checkRateLimit, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import {
  handleIntegrationIngress,
  type IntegrationIngressPrisma,
} from "@/modules/integrations/handle-ingress";
import {
  createSessionFromIntegrationEvent,
  type CreateSessionFromEventPrisma,
  verifyWebhookReplay,
} from "@/modules/integrations";
import { verifyGithubSignature } from "@/modules/integrations/verify-github";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function githubEventType(payload: Record<string, unknown>, eventName: string | null): string {
  const baseType = eventName || "unknown";
  return typeof payload.action === "string" ? `${baseType}.${payload.action}` : baseType;
}

function integrationIdFrom(request: NextRequest): string | undefined {
  return request.headers.get("x-jules-integration-id") ?? request.nextUrl.searchParams.get("integrationId") ?? undefined;
}

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(`webhooks:github:${getClientIp(request)}`, RATE_LIMITS.webhook);
  const headers = rateLimitHeaders(rateLimit);
  if (!rateLimit.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers });
  }

  const rawBody = await request.text();
  const verified = verifyGithubSignature({
    rawBody,
    secret: env.GITHUB_WEBHOOK_SECRET,
    signature: request.headers.get("x-hub-signature-256"),
  });

  if (!verified) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  }

  const replay = verifyWebhookReplay({
    provider: "github",
    nonce: request.headers.get("x-github-delivery"),
  });
  if (!replay.ok) {
    return NextResponse.json(
      { error: "Webhook replay rejected", reason: replay.reason },
      { status: 409, headers },
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch (error) {
    logger.warn({ err: error }, "Invalid GitHub webhook payload");
    return NextResponse.json({ error: "Invalid payload" }, { status: 400, headers });
  }

  if (!isRecord(payload)) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400, headers });
  }

  const eventType = githubEventType(payload, request.headers.get("x-github-event"));
  const result = await handleIntegrationIngress({
    prisma: prisma as unknown as IntegrationIngressPrisma,
    provider: "github",
    eventType,
    payload,
    integrationId: integrationIdFrom(request),
    appUrl: env.NEXT_PUBLIC_APP_URL,
  });

  const sessionResult =
    result.persisted === "integrationEvent"
      ? await createSessionFromIntegrationEvent({
          prisma: prisma as unknown as CreateSessionFromEventPrisma,
          provider: "github",
          eventType,
          payload,
          eventId: result.eventId,
          appUrl: env.NEXT_PUBLIC_APP_URL,
        })
      : null;

  if (result.persisted === "none") {
    logger.warn({ error: result.error }, "GitHub webhook ingress was not persisted");
  }

  return NextResponse.json(
    {
      ok: true,
      ...(result.deepLink ? { deepLink: result.deepLink } : {}),
      ...(sessionResult ? { sessionAction: sessionResult.action } : {}),
    },
    { headers },
  );
}
