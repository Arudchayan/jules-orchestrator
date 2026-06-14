import { setTimeout as delayTimer } from "timers/promises";
import prisma from "@/lib/db";
import { getJulesClient, getSessionId, type Session } from "../jules-api";
import { notify } from "../integrations/notifications";
import { safeFetch } from "@/lib/security";
import { interpolate } from "./context";
import type { WorkflowContext, WorkflowRunOptions, WorkflowStep } from "./types";
import { useAppStore } from "../store";

async function persistSession(
  session: Session,
  sessionId: string,
  prompt: string,
  title: string,
  sourceId: string,
  branch: string | undefined,
  runId: string,
  stepId: string,
): Promise<void> {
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
      workflowStepId: stepId,
    },
  });
}

function updateContextAfterSession(
  step: WorkflowStep,
  session: Session,
  sessionId: string,
  context: WorkflowContext,
  options: WorkflowRunOptions,
): void {
  options.onSessionCreated?.(session);

  context.sessions[step.id] = session;
  context.variables.lastSessionId = sessionId;
  context.variables.lastSessionState = session.state;
  context.variables.lastSessionUrl = session.url;
}

function prepareSessionStepConfig(
  step: WorkflowStep,
  context: WorkflowContext,
): { prompt: string; title: string; sourceId: string; branch: string | undefined } {
  const config = step.config;
  return {
    prompt: interpolate(config.prompt ?? "", context),
    title: interpolate(config.title ?? "", context),
    sourceId: interpolate(config.sourceId ?? "", context),
    branch: config.branch ? interpolate(config.branch, context) : undefined,
  };
}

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

  const { prompt, title, sourceId, branch } = prepareSessionStepConfig(step, context);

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
    requirePlanApproval: step.config.requirePlanApproval ?? true,
    automationMode: step.config.automationMode,
  });

  const sessionId = getSessionId(session);

  await persistSession(session, sessionId, prompt, title, sourceId, branch, runId, step.id);

  updateContextAfterSession(step, session, sessionId, context, options);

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

export async function executeApprovalStep(
  step: WorkflowStep,
  _context: WorkflowContext,
  _runId: string,
  _options: WorkflowRunOptions
): Promise<{ approved: boolean; approvedBy?: string }> {
  const config = step.config;

  if (config.autoApprove) {
    return { approved: true, approvedBy: "auto" };
  }

  throw new Error(
    "Manual approval steps are not supported. Set autoApprove: true on the step config to proceed automatically."
  );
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

function interpolateRpcParams(
  config: WorkflowStep["config"],
  context: WorkflowContext,
): Record<string, unknown> {
  const rpcParams: Record<string, unknown> = {};
  if (config.rpcParams) {
    for (const [key, value] of Object.entries(config.rpcParams)) {
      if (typeof value === "string") {
        rpcParams[key] = interpolate(value, context);
      } else {
        rpcParams[key] = value;
      }
    }
  }
  return rpcParams;
}

function findAgentGroupById(agentGroupId: string) {
  const store = useAppStore.getState();
  for (const g of store.agentGroups) {
    if (g.id === agentGroupId) {
      return g;
    }
  }
  return undefined;
}

export async function executeAgentGroupStep(
  step: WorkflowStep,
  context: WorkflowContext
): Promise<unknown> {
  const config = step.config;
  const agentGroupId = interpolate(config.agentGroupId ?? "", context);
  const rpcMethod = interpolate(config.rpcMethod ?? "handoff", context);
  const rpcParams = interpolateRpcParams(config, context);

  if (!agentGroupId) {
    throw new Error("Agent Group step requires an agentGroupId");
  }

  const agentGroup = findAgentGroupById(agentGroupId);

  if (!agentGroup) {
    throw new Error(`Agent Group not found: ${agentGroupId}`);
  }

  const requestPayload = { method: rpcMethod, params: rpcParams };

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

  return responseBody;
}
