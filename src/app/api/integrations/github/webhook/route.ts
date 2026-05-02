// GitHub webhook endpoint
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { githubActionsHandler } from "@/lib/integrations/github/handler";
import { getCachedConfig } from "@/lib/security";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import type { Logger } from "pino";
import type { IntegrationEvent } from "@/lib/integrations/types";

function createGithubWebhookLogger(request: NextRequest): { deliveryId: string; log: Logger } {
  const deliveryId = request.headers.get("x-github-delivery")?.trim() ?? "";
  const requestId =
    deliveryId ||
    request.headers.get("x-request-id")?.trim() ||
    crypto.randomUUID();
  return {
    deliveryId,
    log: logger.child({ requestId, route: "integrations/github/webhook" }),
  };
}

// POST /api/integrations/github/webhook
// eslint-disable-next-line complexity, max-lines-per-function -- verified webhook flow; narrow refactor tracked separately
async function POST_HANDLER(request: NextRequest) {
  const rateLimit = checkRateLimit(`integrations:webhook:github:${getClientIp(request)}`, RATE_LIMITS.webhook);
  if (!rateLimit.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: rateLimitHeaders(rateLimit) });
  }

  const { deliveryId, log } = createGithubWebhookLogger(request);

  try {
    const payload = await request.text();
    const signature = request.headers.get("x-hub-signature-256") || "";

    const integrations = await prisma.integration.findMany({
      where: {
        type: "github_actions",
        isActive: true,
      },
    });

    if (integrations.length === 0) {
      log.warn("Received GitHub webhook but no active integration found");
      return NextResponse.json({ error: "No active GitHub integration" }, { status: 404 });
    }

    let matchedIntegration = null;
    let hasConfiguredSecret = false;

    // Single pass to decrypt configs and find the matching integration to avoid redundant decryption mappings
    for (const integration of integrations) {
      const config = getCachedConfig<{ webhookSecret?: string }>(integration);
      const secret = config.webhookSecret;

      if (typeof secret === "string" && secret.length > 0) {
        hasConfiguredSecret = true;
        if (signature && githubActionsHandler.verifySignature(payload, signature, secret)) {
          matchedIntegration = { integration, config };
          break; // Stop decrypting once we find a match
        }
      }
    }

    if (!hasConfiguredSecret) {
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 401 });
    }

    if (!signature) {
      return NextResponse.json({ error: "Missing signature" }, { status: 401 });
    }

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

    const event = await githubActionsHandler.parseWebhook(parsedPayload, headers);

    if (!event) {
      return NextResponse.json({ message: "Event ignored" });
    }

    // Create the event in the database
    const dbEvent = await prisma.integrationEvent.create({
      data: {
        integrationId: integration.id,
        eventType: event.type,
        payload: JSON.stringify({
          ...event.payload,
          metadata: event.metadata,
          deliveryId: deliveryId || undefined,
        }),
        status: "pending",
      },
    });

    // Handle the event
    if (event.type === "ci.failed") {
      void handleWorkflowRun(event, dbEvent.id, integration.id).catch((err) => log.error({ err }, "handleWorkflowRun failed"));
      return NextResponse.json({ success: true, message: "CI auto-fix queued", eventId: dbEvent.id });
    } else if (event.type === "issue.created" || event.type === "issue.updated") {
      return NextResponse.json({ message: "Event ignored" });
    }

    return NextResponse.json({ success: true, eventId: dbEvent.id });
  } catch (error) {
    log.error({ err: error }, "GitHub webhook processing failed");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

interface WorkflowRunData {
  status?: string;
  conclusion?: string;
  name?: string;
  id?: string | number;
}

async function handleWorkflowRun(
  event: IntegrationEvent,
  eventId: string,
  integrationId: string
) {
  void integrationId;
  const workflowRun = event.payload.workflow_run as WorkflowRunData | undefined;
  const meta = event.metadata || {};

  if (workflowRun?.status === "completed" && workflowRun?.conclusion === "failure") {
    // Start an auto-fix session
    const julesClient = getJulesClient();
    if (!julesClient) {
      throw new Error("Jules API client not configured");
    }

    const autoFixRequest = await githubActionsHandler.createAutoFixRequest(event);
    if (!autoFixRequest) {
      return NextResponse.json({ message: "No auto-fix request generated" });
    }
    const session = await julesClient.createSession({
      prompt: autoFixRequest.prompt,
      title: `Auto-fix: ${workflowRun.name} failure`,
      sourceContext: {
        source: autoFixRequest.sourceId,
        githubRepoContext: {
          startingBranch: meta.branch,
        },
      },
      requirePlanApproval: false,
      automationMode: "AUTO_CREATE_PR",
      metadata: {
        triggerSource: `github_actions:run:${workflowRun?.id || "unknown"}`,
        triggerPayload: JSON.stringify(autoFixRequest.triggeredBy),
      },
    });

    await prisma.integrationEvent.update({
      where: { id: eventId },
      data: {
        status: "processed",
        processedAt: new Date(),
        sessionId: session.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Auto-fix session created",
      sessionId: session.id,
    });
  }

  return NextResponse.json({ success: true, message: "No auto-fix needed" });
}

export const POST = withErrorHandler(POST_HANDLER);

// Helper function to get jules client
function getJulesClient() {
  // Mock function - in a real app, this would return a configured Jules API client
  return {
    createSession: async (params: {
      prompt: string;
      title: string;
      sourceContext?: { source?: string; githubRepoContext?: { startingBranch?: string } };
      requirePlanApproval?: boolean;
      automationMode?: string;
      metadata?: Record<string, string>;
    }) => {
      return { id: `session-${Date.now()}`, name: `sessions/session-${Date.now()}`, ...params };
    },
  };
}
