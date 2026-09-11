import { setTimeout as delayTimer } from "timers/promises";
import prisma from "@/lib/db";
import { getJulesClient, getSessionId, type Session } from "../jules-api";
import { getServerJulesClientForUser } from "@/modules/jules-bridge/server-key";
import { notify } from "../integrations/notifications";
import { safeFetch } from "@/lib/security";
import { ApprovalRequiredError } from "./approval";
import { interpolate } from "./context";
import type { WorkflowContext, WorkflowRunOptions, WorkflowStep } from "./types";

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
  // getJulesClient() is browser-only (null on the server), so fall back to the
  // vaulted per-user server client. Callers may inject a client via options.
  const client =
    options.julesClient ??
    getJulesClient() ??
    (await getServerJulesClientForUser(prisma, options.julesUserId ?? null));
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
  const delaySeconds = Number(step.config.delay ?? step.config.timeoutSeconds ?? 0);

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
  const channels = step.config.channels ?? (step.config.channel ? [step.config.channel] : ["slack"]);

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
  context: WorkflowContext,
  _runId: string,
  _options: WorkflowRunOptions
): Promise<{ approved: boolean; approvedBy?: string; note?: string }> {
  const config = step.config;

  if (config.autoApprove) {
    return { approved: true, approvedBy: "auto" };
  }

  const prior = context.approvals?.[step.id];
  if (prior?.approved) {
    return {
      approved: true,
      approvedBy: prior.approvedBy,
      ...(prior.note ? { note: prior.note } : {}),
    };
  }

  const prompt =
    interpolate(config.message ?? "", context).trim() || "Operator approval required";
  throw new ApprovalRequiredError(step.id, prompt);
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

  if (!agentGroupId) {
    throw new Error("Agent Group step requires an agentGroupId");
  }

  throw new Error("Agent Group steps are not available in the Month 1 triage console.");
}
