// Vercel webhook endpoint
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { vercelHandler } from "@/lib/integrations/vercel/handler";
import { decryptConfig } from "@/lib/encryption";
import { verifyWebhookSignature } from "@/lib/security";

// POST /api/integrations/vercel/webhook
export async function POST(request: NextRequest) {
  try {
    const payload = await request.text();
    const signature = request.headers.get("x-vercel-signature") || "";

    // Parse the payload
    let parsedPayload: Record<string, unknown>;
    try {
      parsedPayload = JSON.parse(payload);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    // Find the Vercel integration to get the secret
    const integration = await prisma.integration.findFirst({
      where: {
        type: "vercel",
        isActive: true,
        deletedAt: null,
      },
    });

    if (!integration) {
      console.warn("Received Vercel webhook but no active integration found");
      return NextResponse.json({ error: "No active Vercel integration" }, { status: 404 });
    }

    // Parse integration config
    const config = decryptConfig(integration.config);

    // Verify signature if secret is configured
    if (config.webhookSecret && signature) {
      const isValid = verifyWebhookSignature(
        "vercel",
        payload,
        request.headers,
        config.webhookSecret as string
      );
      if (!isValid) {
        return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
      }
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
          // Create a pending session for the auto-fix
          const session = await prisma.session.create({
            data: {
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
          });

          // Update the integration event
          await prisma.integrationEvent.update({
            where: { id: integrationEvent.id },
            data: {
              status: "processed",
              processedAt: new Date(),
              sessionId: session.id,
            },
          });

          // Log the deployment
          await prisma.deployment.create({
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
              autoFixSessionId: session.id,
            },
          });

          return NextResponse.json({
            success: true,
            message: "Auto-fix session created",
            sessionId: session.id,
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
    console.error("Vercel webhook error:", error);
    return NextResponse.json(
      { error: "Failed to process webhook" },
      { status: 500 }
    );
  }
}
