import { setTimeout as delayTimer } from "timers/promises";
import prisma from "@/lib/db";
import { getJulesClient, getSessionId, type Session } from "../jules-api";
import { notify } from "../integrations/notifications";
import { safeFetch } from "@/lib/security";
import { interpolate } from "./context";
import type { WorkflowContext, WorkflowRunOptions, WorkflowStep } from "./types";
import { createA2ARequest, normalizeA2APayload } from "./a2a-protocol";
import { useAppStore } from "../store";

// eslint-disable-next-line complexity
export async function executeSessionStep(
  step: WorkflowStep,
  context: WorkflowContext,
  runId: string,
  options: WorkflowRunOptions
): Promise<{ sessionId: string; session: Session }> {
  const client = getJulesClient();
  if (!client) {
    throw new Error("Jules API client not configured. Add an API key in Settings.");
  }

  const config = step.config;
  const prompt = interpolate(config.prompt ?? "", context);
  const title = interpolate(config.title ?? "", context);
  const sourceId = interpolate(config.sourceId ?? "", context);
  const branch = config.branch ? interpolate(config.branch, context) : undefined;

  if (!prompt) {
    throw new Error("Session step requires a prompt");
  }

  if (!sourceId) {
    throw new Error("Session step requires a sourceId");
  }

  const session = await client.createSession({
    prompt,
    title: title || undefined,
    sourceContext: {
      source: sourceId,
      ...(branch ? { githubRepoContext: { startingBranch: branch } } : {}),
    },
    requirePlanApproval: config.requirePlanApproval ?? true,
    automationMode: config.automationMode,
  });

  const sessionId = getSessionId(session);

  await prisma.session.create({
    data: {
      julesSessionId: sessionId,
      julesSessionName: session.name,
      title: session.title || title,
      prompt,
      state: session.state,
      sourceId,
      branch,
      triggeredBy: "workflow",
      workflowRunId: runId,
      workflowStepId: step.id,
    },
  });

  options.onSessionCreated?.(session);

  context.sessions[step.id] = session;
  context.variables.lastSessionId = sessionId;
  context.variables.lastSessionState = session.state;
  context.variables.lastSessionUrl = session.url;

  return { sessionId, session };
}

export async function executeDelayStep(
  step: WorkflowStep,
  _context: WorkflowContext,
  options: WorkflowRunOptions
): Promise<{ delaySeconds: number }> {
  const delaySeconds = Number(step.config.delay ?? 0);

  if (delaySeconds > 0) {
    try {
      await delayTimer(delaySeconds * 1000, undefined, { signal: options.signal });
    } catch (error: unknown) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Workflow aborted");
      }
      throw error;
    }
    currentDelay = Math.min(currentDelay * 1.5, 60000);
  }

  return { delaySeconds };
}

export async function executeNotificationStep(
  step: WorkflowStep,
  context: WorkflowContext
): Promise<{ sent: boolean }> {
  const message = interpolate(step.config.message ?? "", context);
  const channels = step.config.channels ?? ["slack"];

  await notify({
    type: "info",
    title: step.name || "Workflow Notification",
    message,
    channels,
  });

  return { sent: true };
}

// eslint-disable-next-line complexity
export async function executeApprovalStep(
  step: WorkflowStep,
  context: WorkflowContext,
  runId: string,
  options: WorkflowRunOptions
): Promise<{ approved: boolean; approvedBy?: string }> {
  const config = step.config;

  if (config.autoApprove) {
    return { approved: true, approvedBy: "auto" };
  }

  const request = await prisma.approvalRequest.create({
    data: {
      type: "workflow_step",
      title: step.name || "Workflow Approval Required",
      description: interpolate(config.message ?? "Please approve this workflow step.", context),
      status: "pending",
      expiresAt: config.timeoutMinutes
        ? new Date(Date.now() + config.timeoutMinutes * 60 * 1000)
        : null,
      workflowRunId: runId,
      contextType: "workflow_run",
      contextId: runId,
    },
  });

  options.onApprovalRequired?.(step.id, request.id);

  await notify({
    type: "warning",
    title: "Approval Required",
    message: request.description || "A workflow step requires your approval.",
    channels: ["slack", "discord"],
    data: {
      buttons: [
        { text: "Approve", url: `/api/approvals/${request.id}/approve`, style: "primary" },
        { text: "Reject", url: `/api/approvals/${request.id}/reject`, style: "danger" },
      ],
    },
  });

  const timeoutMs = (config.timeoutMinutes ?? 60) * 60 * 1000;
  const startTime = Date.now();
  let currentDelay = 5000;

  while (Date.now() - startTime < timeoutMs) {
    if (options.signal?.aborted) {
      throw new Error("Workflow aborted");
    }

    const updatedRequest = await prisma.approvalRequest.findUnique({
      where: { id: request.id },
      include: { actions: { take: 1, orderBy: { createdAt: "desc" } } },
    });

    if (updatedRequest?.status === "approved") {
      return {
        approved: true,
        approvedBy: updatedRequest.actions[0]?.userId,
      };
    }

    if (updatedRequest?.status === "rejected") {
      throw new Error("Approval rejected");
    }

    try {
      await delayTimer(currentDelay, undefined, { signal: options.signal });
    } catch (error: unknown) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Workflow aborted");
      }
      throw error;
    }
    currentDelay = Math.min(currentDelay * 1.5, 60000);
  }

  await prisma.approvalRequest.update({
    where: { id: request.id },
    data: { status: "expired", resolvedAt: new Date() },
  });

  throw new Error("Approval timed out");
}

export async function executeWebhookStep(
  step: WorkflowStep,
  context: WorkflowContext
): Promise<{ status: number; body: unknown }> {
  const config = step.config;
  const url = interpolate(config.url ?? "", context);
  const method = config.method ?? "POST";
  const body = config.body ? interpolate(config.body, context) : undefined;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (config.headers) {
    for (const [key, value] of Object.entries(config.headers)) {
      headers[key] = interpolate(value, context);
    }
  }

  const response = await safeFetch(url, {
    method,
    headers,
    body: body ? body : undefined,
  });

  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch {
    responseBody = await response.text();
  }

  if (!response.ok) {
    throw new Error(`Webhook failed with status ${response.status}`);
  }

  return { status: response.status, body: responseBody };
}

export async function executeAgentGroupStep(
  step: WorkflowStep,
  context: WorkflowContext
): Promise<unknown> {
  const config = step.config;
  const agentGroupId = interpolate(config.agentGroupId ?? "", context);
  const rpcMethod = interpolate(config.rpcMethod ?? "handoff", context);
  
  const rpcParams: Record<string, unknown> = {};
  if (config.rpcParams) {
    for (const [key, value] of Object.entries(config.rpcParams)) {
        if (typeof value === 'string') {
            rpcParams[key] = interpolate(value, context);
        } else {
            rpcParams[key] = value;
        }
    }
  }

  if (!agentGroupId) {
    throw new Error("Agent Group step requires an agentGroupId");
  }

  const store = useAppStore.getState();
  const agentGroup = store.agentGroups.find(g => g.id === agentGroupId);

  if (!agentGroup) {
    throw new Error(`Agent Group not found: ${agentGroupId}`);
  }

  const requestPayload = createA2ARequest(rpcMethod, rpcParams);

  const response = await safeFetch(agentGroup.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestPayload),
  });

  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch {
    responseBody = await response.text();
  }

  if (!response.ok) {
    throw new Error(`Agent Group RPC failed with status ${response.status}: ${JSON.stringify(responseBody)}`);
  }

  return normalizeA2APayload(responseBody, agentGroup.framework);
}
