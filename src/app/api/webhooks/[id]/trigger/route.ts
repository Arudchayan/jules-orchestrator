// Webhook trigger endpoint - receives external webhook calls
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { verifyHmacSignature } from "@/lib/integrations/utils";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";


interface RouteParams {
  params: Promise<{ id: string }>;
}

// POST /api/webhooks/[id]/trigger - Trigger a webhook
async function POST_HANDLER(request: NextRequest, { params }: RouteParams) {
  // Rate limiting for webhook endpoints
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`webhook:trigger:${ip}`, RATE_LIMITS.webhook);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  const startTime = Date.now();
  let webhookId: string;
  let payload: string;
  let isVerified = false;

  try {
    webhookId = (await params).id;
    payload = await request.text();

    // Find webhook
    const webhook = await prisma.webhook.findUnique({
      where: { id: webhookId },
      include: {
        workflow: true,
      },
    });

    if (!webhook) {
      return NextResponse.json(
        { error: "Webhook not found" },
        { status: 404 }
      );
    }

    // Rate limiting by Webhook ID (prevent targeted flooding/log exhaustion)
    const webhookRateLimit = checkRateLimit(`webhook:trigger:${webhook.id}`, RATE_LIMITS.webhook);
    if (!webhookRateLimit.success) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: rateLimitHeaders(webhookRateLimit) }
      );
    }

    if (!webhook.isActive) {
      // Don't log payload for disabled webhooks to prevent storage exhaustion
      logInvocation(webhookId, "", request.headers, "ignored", "Webhook is disabled");
      return NextResponse.json(
        { error: "Webhook is disabled" },
        { status: 403 }
      );
    }

    // Verify signature
    const signature = request.headers.get("x-webhook-signature") ||
                      request.headers.get("x-hub-signature-256") ||
                      request.headers.get("x-signature");

    if (!signature) {
      // Security: Don't log payload for unauthenticated requests
      logInvocation(webhookId, "", request.headers, "failed", "Missing signature");
      return NextResponse.json(
        { error: "Missing signature" },
        { status: 401 }
      );
    }

    const isValid = verifyHmacSignature(payload, signature, webhook.secret);
    if (!isValid) {
      // Security: Don't log payload for unauthenticated requests
      logInvocation(webhookId, "", request.headers, "failed", "Invalid signature");
      return NextResponse.json(
        { error: "Invalid signature" },
        { status: 401 }
      );
    }

    isVerified = true;

    // Parse payload
    let parsedPayload: Record<string, unknown>;
    try {
      parsedPayload = JSON.parse(payload);
    } catch {
      parsedPayload = { raw: payload };
    }

    // Process the webhook
    const result = await processWebhook(webhook, parsedPayload, request.headers);

    logInvocation(
      webhookId,
      payload,
      request.headers,
      "success",
      JSON.stringify(result)
    );

    return NextResponse.json({
      success: true,
      ...result,
      processingTime: Date.now() - startTime,
    });
  } catch (error) {
    logger.error({ err: error }, "Webhook trigger error:");
    const errorMessage = error instanceof Error ? error.message : "Unknown error";

    if (webhookId!) {
      const logPayload = isVerified && payload! ? payload! : "[Payload omitted - Unauthenticated]";
      logInvocation(webhookId, logPayload, request.headers, "failed", errorMessage);
    }

    return NextResponse.json(
      { error: "Failed to process webhook", details: errorMessage },
      { status: 500 }
    );
  }
}

async function processWebhook(
  webhook: { id: string; workflowId: string | null; workflow: { id: string; name: string } | null },
  payload: Record<string, unknown>,
  _headers: Headers  // Reserved for future use (e.g., forwarding headers)
): Promise<{ workflowTriggered?: boolean; workflowRunId?: string; sessionCreated?: boolean; message: string }> {
  // Extract common fields from payload
  void _headers;
  const event = payload.event as string | undefined;
  const action = payload.action as string | undefined;
  const variables = (payload.variables || payload.data || {}) as Record<string, unknown>;

  // If webhook is bound to a workflow, trigger it
  if (webhook.workflowId && webhook.workflow) {
    // Create a workflow run
    const run = await prisma.workflowRun.create({
      data: {
        workflowId: webhook.workflowId,
        status: "pending",
        triggeredBy: "webhook",
        triggerData: JSON.stringify({
          webhookId: webhook.id,
          event,
          action,
          variables,
          timestamp: new Date().toISOString(),
        }),
        context: JSON.stringify(variables),
      },
    });

    // Queue the workflow for execution
    // In a production app, this would be handled by a job queue
    return {
      workflowTriggered: true,
      workflowRunId: run.id,
      message: `Workflow "${webhook.workflow.name}" queued for execution`,
    };
  }

  // If no workflow bound, check for direct session creation
  const prompt = payload.prompt as string | undefined;
  const sourceId = payload.sourceId as string | undefined;

  if (prompt && sourceId) {
    // Create a session record (actual Jules API call would happen here)
    const session = await prisma.session.create({
      data: {
        julesSessionId: `pending-${Date.now()}`,
        title: (payload.title as string) || "Webhook-triggered session",
        prompt,
        state: "PENDING",
        sourceId,
        branch: payload.branch as string | undefined,
        triggeredBy: "webhook",
        triggerSource: webhook.id,
        triggerPayload: JSON.stringify(payload),
      },
    });

    return {
      sessionCreated: true,
      message: `Session created with ID: ${session.id}`,
    };
  }

  return {
    message: "Webhook received but no action taken. Bind to a workflow or provide prompt/sourceId.",
  };
}

async function logInvocation(
  webhookId: string,
  payload: string,
  headers: Headers,
  status: string,
  response: string
) {
  try {
    const headerObj: Record<string, string> = {};
    headers.forEach((value, key) => {
      // Don't log sensitive headers
      if (!key.toLowerCase().includes("authorization") && !key.toLowerCase().includes("cookie")) {
        headerObj[key] = value;
      }
    });

    await prisma.webhookInvocation.create({
      data: {
        webhookId,
        payload: payload.slice(0, 10000), // Limit payload size
        headers: JSON.stringify(headerObj),
        source: getClientIp(headers),
        status,
        response: response.slice(0, 5000),
      },
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to log webhook invocation:");
  }
}

export const POST = withErrorHandler(POST_HANDLER);
