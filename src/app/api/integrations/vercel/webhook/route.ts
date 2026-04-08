// Vercel webhook endpoint
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { decryptConfig } from "@/lib/security";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import { vercelHandler } from "@/lib/integrations/vercel/handler";
import crypto from "crypto";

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
      const config = decryptConfig<{ webhookSecret?: string }>(integration.config);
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

    const event = await vercelHandler.parseEvent(parsedPayload);

    if (!event) {
      return NextResponse.json({ message: "Event ignored" });
    }

    // Create the event in the database
    const integrationEvent = await prisma.integrationEvent.create({
      data: {
        integrationId: integration.id,
        externalId: event.id,
        type: event.type,
        payload: JSON.stringify(event.payload),
        status: "pending",
      },
    });

    // Handle the event
    if (event.type === "deployment_failed") {
        const autoFixRequest = await vercelHandler.createAutoFixRequest(event);
        if (autoFixRequest) {
          const sessionId = crypto.randomUUID();

          // ⚡ PERFORMANCE OPTIMIZATION: Use Prisma $transaction to batch sequential updates
          // and eliminate waterfall roundtrips.
          await prisma.$transaction([
            // Create a pending session for the auto-fix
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

            // Update the integration event
            prisma.integrationEvent.update({
              where: { id: integrationEvent.id },
              data: {
                status: "processed",
                processedAt: new Date(),
                sessionId: sessionId,
              },
            }),

            // Log the deployment
            prisma.vercelDeployment.update({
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
    logger.error("Vercel webhook processing failed", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export const POST = withErrorHandler(POST_HANDLER);
