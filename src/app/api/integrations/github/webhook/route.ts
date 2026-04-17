// GitHub webhook endpoint
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { githubActionsHandler } from "@/lib/integrations/github/handler";
import { decryptConfig } from "@/lib/security";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";



// Simple in-memory cache to mitigate N+1 queries during webhook floods
const watchCache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL = 60000; // 1 minute
const MAX_CACHE_SIZE = 1000;

async function getCachedWatch<T>(cacheKey: string, queryFn: () => Promise<T>): Promise<T> {
  const cached = watchCache.get(cacheKey);
  const now = Date.now();
  if (cached && now - cached.timestamp < CACHE_TTL) {
    return cached.data as T;
  }

  const data = await queryFn();

  if (watchCache.size >= MAX_CACHE_SIZE) {
    // Simple eviction to prevent memory leaks in unbounded Maps
    watchCache.clear();
  }

  watchCache.set(cacheKey, { data, timestamp: now });
  return data;
}

// POST /api/integrations/github/webhook
async function POST_HANDLER(request: NextRequest) {
  const rateLimit = checkRateLimit(`integrations:webhook:github:${getClientIp(request)}`, RATE_LIMITS.webhook);
  if (!rateLimit.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: rateLimitHeaders(rateLimit) });
  }

  try {
    const payload = await request.text();
    const signature = request.headers.get("x-hub-signature-256") || "";
    const eventType = request.headers.get("x-github-event") || "";
    const deliveryId = request.headers.get("x-github-delivery") || "";

    const integrations = await prisma.integration.findMany({
      where: {
        type: "github_actions",
        isActive: true,
      },
    });

    if (integrations.length === 0) {
      logger.warn("Received GitHub webhook but no active integration found");
      return NextResponse.json({ error: "No active GitHub integration" }, { status: 404 });
    }

    let matchedIntegration = null;
    let hasConfiguredSecret = false;

    // Single pass to decrypt configs and find the matching integration to avoid redundant decryption mappings
    for (const integration of integrations) {
      const config = decryptConfig<{ webhookSecret?: string }>(integration.config);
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
        payload: JSON.stringify({ ...event.payload, metadata: event.metadata, deliveryId }),
        status: "pending",
      },
    });

    // Handle the event
    if (event.type === "ci.failed") {
      return handleWorkflowRun(event as any, dbEvent.id, integration.id);
    } else if (event.type === "issue.created" || event.type === "issue.updated") {
      // In a real app, we would process this asynchronously or in a background job
      // For this demo, we'll process it inline for a few events if they are small
      return handleIssues([{ event: event as any, eventId: dbEvent.id, integrationId: integration.id }]);
    }

    return NextResponse.json({ success: true, eventId: dbEvent.id });
  } catch (error) {
    logger.error({ err: error }, "GitHub webhook processing failed");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

async function handleWorkflowRun(
  event: { type: string; payload: Record<string, unknown>; metadata?: { branch?: string; repoOwner?: string; repoName?: string } },
  eventId: string,
  integrationId: string
) {
  void integrationId;
  const workflowRun = event.payload.workflow_run as any;
  const meta = event.metadata || {};

  if (workflowRun?.status === "completed" && workflowRun?.conclusion === "failure") {
    // Check if there's a CI watch for this repo
    const cacheKey = `ci:github_actions:${meta.repoOwner}/${meta.repoName}`;
    const watch = await getCachedWatch(cacheKey, () =>
      prisma.cIWatch.findFirst({
        where: {
          platform: "github_actions",
          repoOwner: meta.repoOwner,
          repoName: meta.repoName,
          isActive: true,
        },
      })
    );

    if (!watch || !watch.autoFixOnFail) {
      await prisma.integrationEvent.update({
        where: { id: eventId },
        data: { status: "ignored", processedAt: new Date() },
      });
      return NextResponse.json({ message: "No auto-fix CI watch found" });
    }

    // Start an auto-fix session
    const julesClient = getJulesClient();
    if (!julesClient) {
      throw new Error("Jules API client not configured");
    }

    const autoFixRequest = await githubActionsHandler.createAutoFixRequest(event as any);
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

    // Log the CI run
    await prisma.cIRun.create({
      data: {
        watchId: watch.id,
        externalId: String(workflowRun?.id || ""),
        workflowName: String(workflowRun?.name || ""),
        status: "completed",
        conclusion: "failure",
        branch: meta.branch,
        commit: meta.branch,
        autoFixAttempted: true,
        autoFixSessionId: session.id,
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

async function handleIssues(
  events: Array<{ event: { type: string; payload: Record<string, unknown>; metadata?: { repoOwner?: string; repoName?: string } }; eventId: string; integrationId: string }>
) {
  if (events.length === 0) return NextResponse.json({ success: true });

  const projectIds = [...new Set(events.map((e) => `${e.event.metadata?.repoOwner}/${e.event.metadata?.repoName}`))];

  const watches = await prisma.issueWatch.findMany({
    where: {
      platform: "github_issues",
      projectId: { in: projectIds },
      isActive: true,
    },
  });

  const watchMap = new Map(watches.map((w) => [w.projectId, w]));

  const results = [];
  const now = new Date();

  // Process all events in a single batch to avoid N+1 queries
  const issuesToCreate: any[] = [];
  const ignoredEventIds: string[] = [];
  const processedEventIds: string[] = [];

  for (const { event, eventId, integrationId } of events) {
    void integrationId;
    const meta = event.metadata || {};
    const projectId = `${meta.repoOwner}/${meta.repoName}`;
    const issuePayload = event.payload as { issue?: { id?: number; number?: number; title?: string; body?: string; labels?: Array<{ name: string }> } };
    const issue = issuePayload.issue;

    if (!issue) {
      results.push({ success: true, eventId });
      continue;
    }

    const watch = watchMap.get(projectId);

    if (!watch) {
      ignoredEventIds.push(eventId);
      results.push({ message: "No matching issue watch found", eventId });
      continue;
    }

    // Track the issue
    issuesToCreate.push({
      watchId: watch.id,
      externalId: String(issue.id),
      title: issue.title || "",
      body: issue.body || null,
      labels: JSON.stringify(issue.labels?.map((l) => l.name) || []),
      status: "open",
    });

    processedEventIds.push(eventId);
    results.push({ success: true, eventId });
  }

  const transactions = [];

  if (issuesToCreate.length > 0) {
    transactions.push(prisma.trackedIssue.createMany({ data: issuesToCreate }));
  }

  if (ignoredEventIds.length > 0) {
    transactions.push(prisma.integrationEvent.updateMany({
      where: { id: { in: ignoredEventIds } },
      data: { status: "ignored", processedAt: now },
    }));
  }

  if (processedEventIds.length > 0) {
    transactions.push(prisma.integrationEvent.updateMany({
      where: { id: { in: processedEventIds } },
      data: { status: "processed", processedAt: now },
    }));
  }

  if (transactions.length > 0) {
    await prisma.$transaction(transactions);
  }

  return NextResponse.json({ results });
}

export const POST = withErrorHandler(POST_HANDLER);

// Helper function to get jules client
function getJulesClient() {
  // Mock function - in a real app, this would return a configured Jules API client
  return {
    createSession: async (params: any) => {
      return { id: `session-${Date.now()}`, name: `sessions/session-${Date.now()}`, ...params };
    },
  };
}
