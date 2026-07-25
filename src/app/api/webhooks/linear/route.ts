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
import { verifyLinearSignature } from "@/modules/integrations/verify-linear";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function linearEventType(payload: Record<string, unknown>): string {
  const type = typeof payload.type === "string" ? payload.type : "unknown";
  return typeof payload.action === "string" ? `${type}.${payload.action}` : type;
}

function integrationIdFrom(request: NextRequest): string | undefined {
  return request.headers.get("x-jules-integration-id") ?? request.nextUrl.searchParams.get("integrationId") ?? undefined;
}

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(`webhooks:linear:${getClientIp(request)}`, RATE_LIMITS.webhook);
  const headers = rateLimitHeaders(rateLimit);
  if (!rateLimit.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers });
  }

  const rawBody = await request.text();
  const verified = verifyLinearSignature({
    rawBody,
    secret: env.LINEAR_WEBHOOK_SECRET,
    signature: request.headers.get("linear-signature") ?? request.headers.get("x-linear-signature"),
    sharedSecretHeader:
      request.headers.get("x-jules-webhook-secret") ?? request.headers.get("x-webhook-secret"),
  });

  if (!verified) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  }

  const linearTimestamp =
    request.headers.get("linear-timestamp") ?? request.headers.get("x-linear-timestamp");
  const replay = verifyWebhookReplay({
    provider: "linear",
    nonce:
      request.headers.get("linear-delivery") ??
      request.headers.get("x-linear-delivery") ??
      request.headers.get("linear-webhook-id") ??
      request.headers.get("linear-signature") ??
      request.headers.get("x-linear-signature"),
    timestampSeconds: linearTimestamp ? Number(linearTimestamp) : undefined,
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
    logger.warn({ err: error }, "Invalid Linear webhook payload");
    return NextResponse.json({ error: "Invalid payload" }, { status: 400, headers });
  }

  if (!isRecord(payload)) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400, headers });
  }

  const eventType = linearEventType(payload);
  const result = await handleIntegrationIngress({
    prisma: prisma as unknown as IntegrationIngressPrisma,
    provider: "linear",
    eventType,
    payload,
    integrationId: integrationIdFrom(request),
    appUrl: env.NEXT_PUBLIC_APP_URL,
  });

  const sessionResult =
    result.persisted === "integrationEvent"
      ? await createSessionFromIntegrationEvent({
          prisma: prisma as unknown as CreateSessionFromEventPrisma,
          provider: "linear",
          eventType,
          payload,
          eventId: result.eventId,
          appUrl: env.NEXT_PUBLIC_APP_URL,
        })
      : null;

  if (result.persisted === "none") {
    logger.warn({ error: result.error }, "Linear webhook ingress was not persisted");
  }

  return NextResponse.json(
    {
      ok: true,
      ...(result.deepLink ? { deepLink: result.deepLink } : {}),
      ...(sessionResult ? { sessionAction: sessionResult.action, commentPosted: sessionResult.commentPosted } : {}),
    },
    { headers },
  );
}
