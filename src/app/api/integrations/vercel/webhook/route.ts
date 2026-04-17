// Vercel webhook endpoint
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { decryptConfig } from "@/lib/security";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import { vercelHandler } from "@/lib/integrations/vercel/handler";
import crypto from "crypto";


// Simple in-memory cache to mitigate N+1 decryption queries during webhook floods
const configCache = new Map<string, { config: unknown; timestamp: number; updatedAt: number }>();
const CACHE_TTL = 60000 * 5; // 5 minutes
const MAX_CACHE_SIZE = 1000;

function getCachedConfig<T>(integration: { id: string; config: string; updatedAt: Date }): T {
  const cached = configCache.get(integration.id);
  const now = Date.now();
  const integrationUpdatedAt = integration.updatedAt.getTime();

  if (cached && now - cached.timestamp < CACHE_TTL && cached.updatedAt === integrationUpdatedAt) {
    return cached.config as T;
  }

  const decrypted = decryptConfig<T>(integration.config);

  if (configCache.size >= MAX_CACHE_SIZE) {
    // Simple eviction to prevent memory leaks in unbounded Maps
    configCache.clear();
  }

  configCache.set(integration.id, { config: decrypted, timestamp: now, updatedAt: integrationUpdatedAt });
  return decrypted;
}

// POST /api/integrations/vercel/webhook
async function POST_HANDLER(request: NextRequest) {
  const rateLimit = checkRateLimit(`integrations:webhook:vercel:${getClientIp(request)}`, RATE_LIMITS.webhook);
  if (!rateLimit.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: rateLimitHeaders(rateLimit) });
  }

  try {
    const payload = await request.text();
    const signature = request.headers.get("x-vercel-signature") || "";

    const integrations = await prisma.integration.findMany({
      where: {
        type: "vercel",
        isActive: true,
      },
    });

    if (integrations.length === 0) {
      return NextResponse.json({ error: "No active Vercel integration" }, { status: 404 });
    }

    let matchedIntegration = null;

    for (const integration of integrations) {
      const config = getCachedConfig<{ webhookSecret?: string }>(integration);
      const secret = config.webhookSecret;

      if (secret && signature && vercelHandler.verifySignature(payload, signature, secret)) {
        matchedIntegration = { integration, config };
        break;
      }
    }

    if (!matchedIntegration) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const integration = matchedIntegration.integration;
    const parsedPayload = JSON.parse(payload);

    const event = await vercelHandler.parseWebhook(parsedPayload, {});

    if (!event) {
      return NextResponse.json({ message: "Event ignored" });
    }

    // Create the event in the database
    const integrationEvent = await prisma.integrationEvent.create({
      data: {
        integrationId: integration.id,
        eventType: event.type,
        payload: JSON.stringify({ ...event.payload, eventId: event.id }),
        status: "pending",
      },
    });

    // Handle the event
    if (event.type === "deployment.error") {
        const autoFixRequest = await vercelHandler.createAutoFixRequest(event);
        if (autoFixRequest) {
          const sessionId = crypto.randomUUID();

          await prisma.$transaction([
            prisma.session.create({
              data: {
                id: sessionId,
                julesSessionId: `pending-vercel-${Date.now()}`,
                title: autoFixRequest.title,
                prompt: autoFixRequest.prompt,
                state: "PENDING",
                sourceId: autoFixRequest.sourceId,
                branch: autoFixRequest.branch,
                triggeredBy: "integration",
                triggerSource: `vercel:deployment:${event.id}`,
                triggerPayload: JSON.stringify(autoFixRequest.triggeredBy),
              },
            }),

            prisma.integrationEvent.update({
              where: { id: integrationEvent.id },
              data: {
                status: "processed",
                processedAt: new Date(),
                sessionId: sessionId,
              },
            }),

            prisma.deployment.updateMany({
              where: { externalId: event.id },
              data: {
                autoFixAttempted: true,
                autoFixSessionId: sessionId,
              },
            }),
          ]);

          return NextResponse.json({
            success: true,
            message: "Auto-fix session created",
            sessionId: sessionId,
          });
        }
    }

    return NextResponse.json({ success: true, eventId: integrationEvent.id });
  } catch (error) {
    logger.error({ err: error }, "Vercel webhook processing failed");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export const POST = withErrorHandler(POST_HANDLER);
