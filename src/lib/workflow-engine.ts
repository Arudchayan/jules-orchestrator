<<<<<<< HEAD
// Enhanced Workflow Engine with parallel execution, context passing, approvals, and retry
import prisma from "@/lib/db";
import { getJulesClient, getSessionId, type Session } from "./jules-api";
import { notify } from "./integrations/notifications";
import { calculateBackoff } from "./integrations/utils";
import { safeFetch } from "@/lib/security";
import { approvalEvents } from "./events";

// Types
interface WorkflowContext {
  variables: Record<string, unknown>;
  sessions: Record<string, Session>;
  outputs: Record<string, unknown>;
  errors: string[];
}

export interface StepConfig {
  // Session step
  prompt?: string;
  title?: string;
  sourceId?: string;
  branch?: string;
  requirePlanApproval?: boolean;
  automationMode?: "AUTO_CREATE_PR";

  // Delay step
  delay?: number; // seconds

  // Condition step
  left?: string;
  operator?: "equals" | "not_equals" | "contains" | "greater_than" | "less_than" | "truthy";
  right?: string;

  // Notification step
  message?: string;
  channels?: ("slack" | "discord" | "email" | "teams")[];

  // Approval step
  approvers?: string[];
  timeoutMinutes?: number;
  autoApprove?: boolean;

  // Retry step
  maxRetries?: number;
  backoffMs?: number;
  retryOn?: string[]; // error patterns to retry on

  // Parallel step
  parallelSteps?: string[]; // IDs of steps to run in parallel
  waitForAll?: boolean;

  // Webhook step
  url?: string;
  method?: "GET" | "POST" | "PUT" | "PATCH";
  headers?: Record<string, string>;
  body?: string;
}

export interface WorkflowStep {
  id: string;
  type: "session" | "condition" | "delay" | "notification" | "approval" | "retry" | "parallel" | "webhook";
  name?: string;
  config: StepConfig;
  nextStepId?: string;
  conditionTrueStepId?: string;
  conditionFalseStepId?: string;
}

export interface Workflow {
  id: string;
  name: string;
  steps: WorkflowStep[];
}

interface WorkflowRunOptions {
  signal?: AbortSignal;
  triggerData?: Record<string, unknown>;
  onStepStart?: (stepId: string, stepType: string) => void;
  onStepComplete?: (stepId: string, output: unknown) => void;
  onStepError?: (stepId: string, error: string) => void;
  onApprovalRequired?: (stepId: string, requestId: string) => void;
  onSessionCreated?: (session: Session) => void;
}

// Variable interpolation
function interpolate(template: string, context: WorkflowContext): string {
  return template.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
    const trimmedKey = key.trim();

    // Check variables
    if (trimmedKey.startsWith("var.")) {
      const varName = trimmedKey.slice(4);
      return String(context.variables[varName] ?? "");
    }

    // Check session outputs
    if (trimmedKey.startsWith("session.")) {
      const [, sessionKey, prop] = trimmedKey.split(".");
      const session = context.sessions[sessionKey];
      if (session && prop) {
        return String((session as unknown as Record<string, unknown>)[prop] ?? "");
      }
    }

    // Check step outputs
    if (trimmedKey.startsWith("output.")) {
      const [, stepId, prop] = trimmedKey.split(".");
      const output = context.outputs[stepId] as Record<string, unknown> | undefined;
      if (output && prop) {
        return String(output[prop] ?? "");
      }
    }

    // Direct variable lookup
    if (context.variables[trimmedKey] !== undefined) {
      return String(context.variables[trimmedKey]);
    }

    return "";
  });
}

function resolveValue(value: unknown, context: WorkflowContext): unknown {
  if (typeof value === "string") {
    if (value.startsWith("$")) {
      const key = value.slice(1);
      return context.variables[key];
    }
    return interpolate(value, context);
  }
  return value;
}

// Condition evaluation
function evaluateCondition(config: StepConfig, context: WorkflowContext): boolean {
  const operator = config.operator ?? "truthy";
  const leftValue = resolveValue(config.left ?? "", context);
  const rightValue = resolveValue(config.right ?? "", context);

  switch (operator) {
    case "equals":
      return leftValue === rightValue;
    case "not_equals":
      return leftValue !== rightValue;
    case "contains":
      if (typeof leftValue === "string" && typeof rightValue === "string") {
        return leftValue.includes(rightValue);
      }
      if (Array.isArray(leftValue)) {
        return leftValue.includes(rightValue);
      }
      return false;
    case "greater_than":
      return Number(leftValue) > Number(rightValue);
    case "less_than":
      return Number(leftValue) < Number(rightValue);
    case "truthy":
    default:
      return Boolean(leftValue);
  }
}

// Step executors
async function executeSessionStep(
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

  // Store in database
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

  // Update context
  context.sessions[step.id] = session;
  context.variables.lastSessionId = sessionId;
  context.variables.lastSessionState = session.state;
  context.variables.lastSessionUrl = session.url;

  return { sessionId, session };
}

async function executeDelayStep(
  step: WorkflowStep,
  _context: WorkflowContext,
  options: WorkflowRunOptions
): Promise<{ delaySeconds: number }> {
  const delaySeconds = Number(step.config.delay ?? 0);

  if (delaySeconds > 0) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, delaySeconds * 1000);

      if (options.signal) {
        options.signal.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("Workflow aborted"));
        });
      }
    });
  }

  return { delaySeconds };
}

async function executeNotificationStep(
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

async function executeApprovalStep(
  step: WorkflowStep,
  context: WorkflowContext,
  runId: string,
  options: WorkflowRunOptions
): Promise<{ approved: boolean; approvedBy?: string }> {
  const config = step.config;

  // Auto-approve if configured
  if (config.autoApprove) {
    return { approved: true, approvedBy: "auto" };
  }

  // Create approval request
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

  // Send notification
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

  // Wait for approval
  const timeoutMs = (config.timeoutMinutes ?? 60) * 60 * 1000;

  return new Promise((resolve, reject) => {
    let timeoutId: NodeJS.Timeout;

    const cleanup = () => {
      clearTimeout(timeoutId);
      approvalEvents.off(`approval:${request.id}`, onApprovalEvent);
      if (options.signal) {
        options.signal.removeEventListener("abort", onAbort);
      }
    };

    const onApprovalEvent = (data: { status: string; userId?: string }) => {
      cleanup();
      if (data.status === "approved") {
        resolve({ approved: true, approvedBy: data.userId });
      } else {
        reject(new Error("Approval rejected"));
      }
    };

    const onAbort = () => {
      cleanup();
      reject(new Error("Workflow aborted"));
    };

    approvalEvents.once(`approval:${request.id}`, onApprovalEvent);

    if (options.signal) {
      if (options.signal.aborted) {
        onAbort();
        return;
      }
      options.signal.addEventListener("abort", onAbort);
    }

    timeoutId = setTimeout(async () => {
      cleanup();

      try {
        await prisma.approvalRequest.update({
          where: { id: request.id },
          data: { status: "expired", resolvedAt: new Date() },
        });
      } catch (_err) {
        // Ignore errors from update during timeout
      }

      reject(new Error("Approval timed out"));
    }, timeoutMs);

    // Initial check in case it was approved immediately before we hooked up the listener
    prisma.approvalRequest.findUnique({
      where: { id: request.id },
      include: { actions: { take: 1, orderBy: { createdAt: "desc" } } },
    }).then(updatedRequest => {
      if (updatedRequest?.status === "approved") {
        cleanup();
        resolve({
          approved: true,
          approvedBy: updatedRequest.actions[0]?.userId,
        });
      } else if (updatedRequest?.status === "rejected") {
        cleanup();
        reject(new Error("Approval rejected"));
      }
    }).catch(() => {
      // Ignore initial check errors, the listener/timeout will handle the rest
    });
  });
}

async function executeWebhookStep(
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

  // Security check: Use safeFetch to prevent SSRF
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

async function executeParallelStep(
  step: WorkflowStep,
  workflow: Workflow,
  context: WorkflowContext,
  runId: string,
  options: WorkflowRunOptions
): Promise<{ results: Record<string, unknown> }> {
  const parallelStepIds = step.config.parallelSteps ?? [];
  const stepMap = new Map(workflow.steps.map((s) => [s.id, s]));

  const promises = parallelStepIds.map(async (stepId) => {
    const parallelStep = stepMap.get(stepId);
    if (!parallelStep) {
      return { stepId, error: "Step not found" };
    }

    try {
      const result = await executeStep(parallelStep, workflow, context, runId, options);
      return { stepId, result };
    } catch (error) {
      return { stepId, error: error instanceof Error ? error.message : "Unknown error" };
    }
  });

  const results = await Promise.all(promises);

  const output: Record<string, unknown> = {};
  for (const { stepId, result, error } of results) {
    output[stepId] = error ? { error } : result;
  }

  // Check if any failed
  const failures = results.filter((r) => "error" in r && r.error);
  if (failures.length > 0 && step.config.waitForAll !== false) {
    throw new Error(`Parallel step failures: ${failures.map((f) => f.error).join(", ")}`);
  }

  return { results: output };
}

async function executeStepWithRetry(
  step: WorkflowStep,
  executor: () => Promise<unknown>,
  _options: WorkflowRunOptions
): Promise<unknown> {
  const config = step.config;
  const maxRetries = config.maxRetries ?? 3;
  const baseDelay = config.backoffMs ?? 1000;
  const retryPatterns = config.retryOn ?? [];

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await executor();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Check if we should retry this error
      if (retryPatterns.length > 0) {
        const shouldRetry = retryPatterns.some((pattern) =>
          lastError!.message.toLowerCase().includes(pattern.toLowerCase())
        );
        if (!shouldRetry) {
          throw lastError;
        }
      }

      if (attempt < maxRetries) {
        const delay = calculateBackoff(attempt, baseDelay);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

// Main step executor
async function executeStep(
  step: WorkflowStep,
  workflow: Workflow,
  context: WorkflowContext,
  runId: string,
  options: WorkflowRunOptions
): Promise<unknown> {
  options.onStepStart?.(step.id, step.type);

  // Record step start
  const execution = await prisma.stepExecution.create({
    data: {
      stepId: step.id,
      runId,
      status: "running",
    },
  });

  try {
    let output: unknown;

    const executor = async () => {
      switch (step.type) {
        case "session":
          return executeSessionStep(step, context, runId, options);
        case "delay":
          return executeDelayStep(step, context, options);
        case "notification":
          return executeNotificationStep(step, context);
        case "approval":
          return executeApprovalStep(step, context, runId, options);
        case "webhook":
          return executeWebhookStep(step, context);
        case "parallel":
          return executeParallelStep(step, workflow, context, runId, options);
        case "condition":
          return { result: evaluateCondition(step.config, context) };
        default:
          throw new Error(`Unknown step type: ${step.type}`);
      }
    };

    // Apply retry logic if configured
    if (step.type === "retry" || step.config.maxRetries) {
      output = await executeStepWithRetry(step, executor, options);
    } else {
      output = await executor();
    }

    // Store output in context
    context.outputs[step.id] = output;

    // Update step execution
    await prisma.stepExecution.update({
      where: { id: execution.id },
      data: {
        status: "success",
        completedAt: new Date(),
        output: JSON.stringify(output),
      },
    });

    options.onStepComplete?.(step.id, output);

    return output;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    context.errors.push(`Step ${step.id}: ${errorMessage}`);

    await prisma.stepExecution.update({
      where: { id: execution.id },
      data: {
        status: "failed",
        completedAt: new Date(),
        error: errorMessage,
      },
    });

    options.onStepError?.(step.id, errorMessage);

    throw error;
  }
}

// Get next step ID based on current step and output
function getNextStepId(
  step: WorkflowStep,
  output: unknown,
  workflow: Workflow
): string | null {
  // Condition branching
  if (step.type === "condition") {
    const conditionResult = (output as { result: boolean }).result;
    if (conditionResult && step.conditionTrueStepId) {
      return step.conditionTrueStepId;
    }
    if (!conditionResult && step.conditionFalseStepId) {
      return step.conditionFalseStepId;
    }
  }

  // Explicit next step
  if (step.nextStepId) {
    return step.nextStepId;
  }

  // Default to next step in order
  const currentIndex = workflow.steps.findIndex((s) => s.id === step.id);
  if (currentIndex >= 0 && currentIndex < workflow.steps.length - 1) {
    return workflow.steps[currentIndex + 1].id;
  }

  return null;
}

// Main workflow executor
export async function executeWorkflow(
  workflow: Workflow,
  options: WorkflowRunOptions = {}
): Promise<{
  runId: string;
  status: "completed" | "failed";
  context: WorkflowContext;
}> {
  // Initialize context
  const context: WorkflowContext = {
    variables: {
      workflowId: workflow.id,
      workflowName: workflow.name,
      ...(options.triggerData ?? {}),
    },
    sessions: {},
    outputs: {},
    errors: [],
  };

  // Create workflow run record
  const run = await prisma.workflowRun.create({
    data: {
      workflowId: workflow.id,
      status: "running",
      triggeredBy: options.triggerData ? "webhook" : "manual",
      triggerData: options.triggerData ? JSON.stringify(options.triggerData) : null,
      context: JSON.stringify(context),
    },
  });

  const stepMap = new Map(workflow.steps.map((s) => [s.id, s]));

  try {
    if (workflow.steps.length === 0) {
      await prisma.workflowRun.update({
        where: { id: run.id },
        data: {
          status: "completed",
          completedAt: new Date(),
        },
      });
      return { runId: run.id, status: "completed", context };
    }

    let currentStep: WorkflowStep | undefined = workflow.steps[0];
    let executionCount = 0;
    const maxExecutions = 1000;

    while (currentStep) {
      if (options.signal?.aborted) {
        throw new Error("Workflow aborted");
      }

      if (executionCount >= maxExecutions) {
        throw new Error("Workflow exceeded maximum step executions");
      }
      executionCount++;

      const output = await executeStep(currentStep, workflow, context, run.id, options);

      // Update run context
      await prisma.workflowRun.update({
        where: { id: run.id },
        data: {
          context: JSON.stringify(context),
        },
      });

      // Get next step
      const nextStepId = getNextStepId(currentStep, output, workflow);
      currentStep = nextStepId ? stepMap.get(nextStepId) : undefined;
    }

    // Complete
    await prisma.workflowRun.update({
      where: { id: run.id },
      data: {
        status: "completed",
        completedAt: new Date(),
        context: JSON.stringify(context),
      },
    });

    return { runId: run.id, status: "completed", context };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";

    await prisma.workflowRun.update({
      where: { id: run.id },
      data: {
        status: "failed",
        completedAt: new Date(),
        error: errorMessage,
        context: JSON.stringify(context),
      },
    });

    return { runId: run.id, status: "failed", context };
  }
}

// Helper to trigger workflow by ID
export async function triggerWorkflow(
  workflowId: string,
  triggerData?: Record<string, unknown>,
  options?: Omit<WorkflowRunOptions, "triggerData">
): Promise<{
  runId: string;
  status: "completed" | "failed";
  context: WorkflowContext;
}> {
  // Load workflow from database or store
  const workflowRecord = await prisma.workflow.findUnique({
    where: { id: workflowId },
    include: { steps: { orderBy: { order: "asc" } } },
  });

  if (!workflowRecord) {
    throw new Error("Workflow not found");
  }

  const workflow: Workflow = {
    id: workflowRecord.id,
    name: workflowRecord.name,
    steps: workflowRecord.steps.map((s) => {
      let config: StepConfig = {};
      try {
        config = JSON.parse(s.config) as StepConfig;
      } catch {
        config = {};
      }

      return {
        id: s.id,
        type: s.type as WorkflowStep["type"],
        name: s.name || undefined,
        config,
        nextStepId: s.nextStepId || undefined,
        conditionTrueStepId: s.conditionTrueStepId || undefined,
        conditionFalseStepId: s.conditionFalseStepId || undefined,
      };
    }),
  };

  return executeWorkflow(workflow, { ...options, triggerData });
}
=======
export type { StepConfig, Workflow, WorkflowStep } from "./workflow-engine/types";
export { executeWorkflow, triggerWorkflow } from "./workflow-engine/run-workflow";
>>>>>>> master
