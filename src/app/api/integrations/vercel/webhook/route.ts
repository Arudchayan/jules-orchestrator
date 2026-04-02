// Vercel webhook endpoint
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import crypto from "crypto";
import { vercelHandler } from "@/lib/integrations/vercel/handler";
import { decryptConfig } from "@/lib/security";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";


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
      logger.warn("Received Vercel webhook but no active integration found");
      return NextResponse.json({ error: "No active Vercel integration" }, { status: 404 });
    }

    const integrationWithSecret = integrations
      .map((integration) => ({
        integration,
        config: decryptConfig<{ webhookSecret?: string }>(integration.config),
      }))
      .find((candidate) => typeof candidate.config.webhookSecret === "string" && candidate.config.webhookSecret.length > 0);

    if (!integrationWithSecret?.config.webhookSecret) {
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 401 });
    }

    if (!signature) {
      return NextResponse.json({ error: "Missing signature" }, { status: 401 });
    }

    const matchedIntegration = integrations
      .map((integration) => ({
        integration,
        config: decryptConfig<{ webhookSecret?: string }>(integration.config),
      }))
      .find((candidate) => {
        const secret = candidate.config.webhookSecret;
        return typeof secret === "string" && secret.length > 0
          ? vercelHandler.verifySignature(payload, signature, secret)
          : false;
      });

    if (!matchedIntegration) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const integration = matchedIntegration.integration;

    // Parse the payload securely only after signature is verified
    let parsedPayload: Record<string, unknown>;
    try {
      parsedPayload = JSON.parse(payload);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    // Parse the webhook event
    const headers: Record<string, string> = {};
    request.headers.forEach((value, key) => {
      headers[key] = value;
    });

    const event = await vercelHandler.parseWebhook(parsedPayload, headers);

    if (!event) {
      return NextResponse.json({ message: "Event type not supported" }, { status: 200 });
    }

    // Log the event
    const integrationEvent = await prisma.integrationEvent.create({
      data: {
        integrationId: integration.id,
        eventType: event.type,
        payload: JSON.stringify(event.payload),
        status: "received",
      },
    });

    // Check if this is a deployment error that should trigger auto-fix
    if (event.type === "deployment.error") {
      // Find a deployment watch for this project
      const projectId = (event.payload as { payload?: { project?: { id?: string } } })?.payload?.project?.id;
      
      const watch = await prisma.deploymentWatch.findFirst({
        where: {
          platform: "vercel",
          projectId: projectId || "",
          isActive: true,
          autoFixOnFail: true,
        },
      });

      if (watch) {
        // Create auto-fix request
        const autoFixRequest = await vercelHandler.createAutoFixRequest(event);

        if (autoFixRequest) {
          const sessionId = crypto.randomUUID();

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
            prisma.deployment.create({
              data: {
                watchId: watch.id,
                externalId: event.id,
                platform: "vercel",
                status: "error",
                url: event.metadata?.url,
                branch: event.metadata?.branch,
                commit: event.metadata?.commit,
                errorMessage: (event.payload as { payload?: { error?: { message?: string } } })?.payload?.error?.message,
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
    }

    // Update event as processed
    await prisma.integrationEvent.update({
      where: { id: integrationEvent.id },
      data: {
        status: "processed",
        processedAt: new Date(),
      },
    });

    return NextResponse.json({ success: true, eventId: integrationEvent.id });
  } catch (error) {
    logger.error({ err: error }, "Vercel webhook error:");
    return NextResponse.json(
      { error: "Failed to process webhook" },
      { status: 500 }
    );
  }
}

export const POST = withErrorHandler(POST_HANDLER);
