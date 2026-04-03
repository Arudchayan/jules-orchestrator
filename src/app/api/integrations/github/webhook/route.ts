// GitHub webhook endpoint
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { githubActionsHandler } from "@/lib/integrations/github/handler";
import { decryptConfig } from "@/lib/security";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";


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
          ? githubActionsHandler.verifySignature(payload, signature, secret)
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
    const headers: Record<string, string> = {
      "x-github-event": eventType,
      "x-github-delivery": deliveryId,
    };

    const event = await githubActionsHandler.parseWebhook(parsedPayload, headers);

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

    // Handle different event types
    if (event.type === "ci.failed") {
      return handleCIFailure(event, integrationEvent.id, integration.id);
    }

    if (event.type === "issue.created" || event.type === "issue.assigned") {
      return handleIssues([{ event, eventId: integrationEvent.id, integrationId: integration.id }]);
    }

    if (event.type === "vulnerability.detected") {
      return handleVulnerability(event, integrationEvent.id, integration.id);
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
    logger.error({ err: error }, "GitHub webhook error:");
    return NextResponse.json(
      { error: "Failed to process webhook" },
      { status: 500 }
    );
  }
}

async function handleCIFailure(
  event: { type: string; payload: Record<string, unknown>; metadata?: { repoOwner?: string; repoName?: string; branch?: string } },
  eventId: string,
  integrationId: string
) {
  void integrationId;
  const meta = event.metadata || {};

  // Check if there's a CI watch for this repo
  const watch = await prisma.cIWatch.findFirst({
    where: {
      platform: "github_actions",
      repoOwner: meta.repoOwner || "",
      repoName: meta.repoName || "",
      isActive: true,
      autoFixOnFail: true,
    },
  });

  if (!watch) {
    await prisma.integrationEvent.update({
      where: { id: eventId },
      data: { status: "ignored", processedAt: new Date() },
    });
    return NextResponse.json({ message: "No matching CI watch found" });
  }

  // Create auto-fix request
  const autoFixRequest = await githubActionsHandler.createAutoFixRequest(event as never);

  if (autoFixRequest) {
    // Type the workflow_run payload for TypeScript
    const workflowRunPayload = event.payload as { workflow_run?: { id?: number | string; name?: string } };
    const workflowRun = workflowRunPayload.workflow_run;

    const session = await prisma.session.create({
      data: {
        julesSessionId: `pending-github-${Date.now()}`,
        title: autoFixRequest.title,
        prompt: autoFixRequest.prompt,
        state: "PENDING",
        sourceId: autoFixRequest.sourceId,
        branch: autoFixRequest.branch,
        triggeredBy: "integration",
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

  // Process all events sequentially after bulk fetching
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
      await prisma.integrationEvent.update({
        where: { id: eventId },
        data: { status: "ignored", processedAt: now },
      });
      results.push({ message: "No matching issue watch found", eventId });
      continue;
    }

    // Track the issue
    await prisma.trackedIssue.create({
      data: {
        watchId: watch.id,
        externalId: String(issue.id),
        title: issue.title || "",
        body: issue.body || null,
        labels: JSON.stringify(issue.labels?.map((l) => l.name) || []),
        status: "open",
      },
    });

    let assigned = false;
    let sessionId = undefined;
    // Check if should auto-assign to Jules
    if (watch.autoAssignJules) {
      const autoFixRequest = await githubActionsHandler.createAutoFixRequest(event as never);

      if (autoFixRequest) {
        const session = await prisma.session.create({
          data: {
            julesSessionId: `pending-issue-${Date.now()}`,
            title: autoFixRequest.title,
            prompt: autoFixRequest.prompt,
            state: "PENDING",
            sourceId: autoFixRequest.sourceId,
            triggeredBy: "integration",
            triggerSource: `github_issues:${issue.number}`,
            triggerPayload: JSON.stringify(autoFixRequest.triggeredBy),
          },
        });
        sessionId = session.id;
        assigned = true;
      }
    }

    await prisma.integrationEvent.update({
      where: { id: eventId },
      data: {
        status: "processed",
        processedAt: now,
        ...(sessionId ? { sessionId } : {})
      },
    });

    results.push({
      success: true,
      message: assigned ? "Issue assigned to Jules" : "Issue tracked",
      eventId,
      ...(sessionId ? { sessionId } : {})
    });
  }

  // Return the result of the first event (to maintain compatibility)
  return NextResponse.json(results[0] || { success: true });
}

async function handleVulnerability(
  event: { type: string; payload: Record<string, unknown>; metadata?: { repoOwner?: string; repoName?: string } },
  eventId: string,
  integrationId: string
) {
  void integrationId;
  const meta = event.metadata || {};
  const alertPayload = event.payload as {
    alert?: {
      number?: number;
      security_advisory?: { severity?: string; summary?: string };
      security_vulnerability?: { package?: { name?: string }; first_patched_version?: { identifier?: string } };
    };
  };
  const alert = alertPayload.alert;

  if (!alert) return NextResponse.json({ success: true });

  // Check if there's a vulnerability watch for this repo
  const watch = await prisma.vulnerabilityWatch.findFirst({
    where: {
      platform: "dependabot",
      repoOwner: meta.repoOwner || "",
      repoName: meta.repoName || "",
      isActive: true,
    },
  });

  if (!watch) {
    await prisma.integrationEvent.update({
      where: { id: eventId },
      data: { status: "ignored", processedAt: new Date() },
    });
    return NextResponse.json({ message: "No matching vulnerability watch found" });
  }

  // Track the vulnerability
  await prisma.vulnerability.create({
    data: {
      watchId: watch.id,
      externalId: String(alert.number),
      package: alert.security_vulnerability?.package?.name || "unknown",
      severity: alert.security_advisory?.severity || "unknown",
      title: alert.security_advisory?.summary || "",
      fixedVersion: alert.security_vulnerability?.first_patched_version?.identifier,
      status: "open",
    },
  });

  // Check if should auto-fix
  if (watch.autoFixEnabled) {
    const autoFixRequest = await githubActionsHandler.createAutoFixRequest(event as never);

    if (autoFixRequest) {
      const session = await prisma.session.create({
        data: {
          julesSessionId: `pending-vuln-${Date.now()}`,
          title: autoFixRequest.title,
          prompt: autoFixRequest.prompt,
          state: "PENDING",
          sourceId: autoFixRequest.sourceId,
          triggeredBy: "integration",
          triggerSource: `dependabot:${alert.number}`,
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
        message: "Auto-fix session created for vulnerability",
        sessionId: session.id,
      });
    }
  }

  await prisma.integrationEvent.update({
    where: { id: eventId },
    data: { status: "processed", processedAt: new Date() },
  });

  return NextResponse.json({ success: true, message: "Vulnerability tracked" });
}

export const POST = withErrorHandler(POST_HANDLER);
