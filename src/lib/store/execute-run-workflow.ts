// Deprecated: ADR-001 makes the Prisma workflow engine the durable runner.
// Keep this Zustand runner only for the legacy local workflow UI until it is migrated.
import { toast } from "sonner";
import { getJulesClient, getSessionId, type Source } from "../jules-api";
import type { Workflow, WorkflowStep } from "./types";
import type { WorkflowRunResult } from "./app-state-types";

export type RunWorkflowSnapshot = {
  workflows: Workflow[];
  sources: Source[];
};

type StepContext = {
  lastSessionId: string | undefined;
  lastSessionState: string | undefined;
  lastStepType: string | undefined;
};

function resolveConditionLeftValue(left: string, context: StepContext): string {
  if (left === "$lastSessionState") return context.lastSessionState || "";
  if (left === "$lastSessionId") return context.lastSessionId || "";
  if (left === "$lastStepType") return context.lastStepType || "";
  return left;
}

function evaluateCondition(
  op: string,
  leftValue: string,
  right: string,
): boolean {
  if (op === "truthy") return !!leftValue;
  if (!leftValue) return false;

  if (op === "equals") return leftValue === right;
  if (op === "not_equals") return leftValue !== right;
  if (op === "contains") return leftValue.includes(right);

  const nLeft = parseFloat(leftValue);
  const nRight = parseFloat(right);
  if (isNaN(nLeft + nRight)) return false;

  if (op === "greater_than") return nLeft > nRight;
  if (op === "less_than") return nLeft < nRight;
  return false;
}

function handleConditionStep(
  currentStep: WorkflowStep,
  context: StepContext,
): string | undefined {
  const { left, operator, right } = currentStep.config as Record<string, string>;
  const leftValue = resolveConditionLeftValue(left, context);
  const op = operator || "truthy";
  const isTrue = evaluateCondition(op, leftValue, right || "");
  return isTrue ? currentStep.conditionTrueStepId : currentStep.conditionFalseStepId;
}

async function handleSessionStep(
  currentStep: WorkflowStep,
  workflow: Workflow,
  source: Source,
  defaultBranch: string,
  context: StepContext,
  sessionIds: string[],
  skippedSteps: { id: string; type: WorkflowStep["type"]; reason: string }[],
): Promise<string | undefined> {
  const prompt =
    typeof currentStep.config.prompt === "string" ? currentStep.config.prompt.trim() : "";

  if (!prompt) {
    skippedSteps.push({
      id: currentStep.id,
      type: currentStep.type,
      reason: "Missing prompt template.",
    });
    return undefined;
  }

  const sourceOverride =
    typeof currentStep.config.source === "string" ? currentStep.config.source : source.name;
  const branchOverride =
    typeof currentStep.config.branch === "string" ? currentStep.config.branch : defaultBranch;

  const client = getJulesClient()!;

  try {
    const session = await client.createSession({
      prompt,
      title: workflow.name,
      sourceContext: {
        source: sourceOverride,
        githubRepoContext: { startingBranch: branchOverride },
      },
      requirePlanApproval: true,
    });
    const sid = getSessionId(session);
    sessionIds.push(sid);
    context.lastSessionId = sid;
    context.lastSessionState = session.state;
  } catch (error) {
    console.error("Session creation failed", error);
    skippedSteps.push({
      id: currentStep.id,
      type: currentStep.type,
      reason:
        "Session creation failed: " + (error instanceof Error ? error.message : String(error)),
    });
  }

  return undefined;
}

async function handleDelayStep(
  currentStep: WorkflowStep,
): Promise<string | undefined> {
  const delay = Number(currentStep.config.delay);
  if (Number.isFinite(delay) && delay > 0) {
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, delay * 1000);
      timer.unref?.();
    });
  }
  return undefined;
}

function handleNotificationStep(
  currentStep: WorkflowStep,
  workflow: Workflow,
  notifications: string[],
): string | undefined {
  const message = typeof currentStep.config.message === "string" ? currentStep.config.message : "";
  if (message) {
    toast.info(message, {
      description: `Workflow: ${workflow.name}`,
    });
    notifications.push(message);
  }
  return undefined;
}

function findNextStepIndex(
  stepIndexMap: Map<string, number>,
  nextStepId: string | undefined,
  currentStepIndex: number,
  wasJumped: boolean,
): { nextIndex: number; wasJumped: boolean } | { done: true } {
  if (nextStepId) {
    const nextStepIndex = stepIndexMap.get(nextStepId);
    if (nextStepIndex !== undefined) {
      return { nextIndex: nextStepIndex, wasJumped: true };
    }
    return { done: true };
  }
  if (!wasJumped) {
    return { nextIndex: currentStepIndex + 1, wasJumped: false };
  }
  return { done: true };
}

function findWorkflow(
  snapshot: RunWorkflowSnapshot,
  workflowId: string,
): Workflow {
  for (const item of snapshot.workflows) {
    if (item.id === workflowId) return item;
  }
  throw new Error("Workflow not found.");
}

function validateWorkflow(workflow: Workflow): void {
  if (workflow.steps.length === 0) {
    throw new Error("Add at least one step before running this workflow.");
  }
}

function validateClient(client: unknown): asserts client is NonNullable<typeof client> {
  if (!client) {
    throw new Error("Set your Jules API key in Settings before running workflows.");
  }
}

async function resolveSource(
  snapshot: RunWorkflowSnapshot,
): Promise<{ source: Source; defaultBranch: string }> {
  let source = snapshot.sources[0];
  if (!source) {
    const client = getJulesClient()!;
    const sourceResponse = await client.listSources(1);
    source = sourceResponse.sources?.[0];
  }
  if (!source) {
    throw new Error("No repositories available. Connect one in Settings.");
  }
  const defaultBranch = source.githubRepo?.defaultBranch?.displayName || "main";
  return { source, defaultBranch };
}

async function executeStepByType(
  currentStep: WorkflowStep,
  workflow: Workflow,
  source: Source,
  defaultBranch: string,
  context: StepContext,
  sessionIds: string[],
  skippedSteps: { id: string; type: WorkflowStep["type"]; reason: string }[],
  notifications: string[],
): Promise<string | undefined> {
  if (currentStep.type === "session") {
    return handleSessionStep(
      currentStep, workflow, source, defaultBranch, context, sessionIds, skippedSteps,
    );
  }
  if (currentStep.type === "delay") {
    return handleDelayStep(currentStep);
  }
  if (currentStep.type === "notification") {
    return handleNotificationStep(currentStep, workflow, notifications);
  }
  if (currentStep.type === "condition") {
    return handleConditionStep(currentStep, context);
  }
  skippedSteps.push({
    id: currentStep.id,
    type: currentStep.type,
    reason: "Step type not supported.",
  });
  return undefined;
}

/**
 * Runs a persisted workflow against the Jules API (session steps, delays, conditions, notifications).
 */
export async function executeRunWorkflow(
  snapshot: RunWorkflowSnapshot,
  workflowId: string,
): Promise<WorkflowRunResult> {
  const workflow = findWorkflow(snapshot, workflowId);
  validateWorkflow(workflow);

  const client = getJulesClient();
  validateClient(client);

  const { source, defaultBranch } = await resolveSource(snapshot);

  const sessionIds: string[] = [];
  const skippedSteps: { id: string; type: WorkflowStep["type"]; reason: string }[] = [];
  const notifications: string[] = [];

  const context: StepContext = {
    lastSessionId: undefined,
    lastSessionState: undefined,
    lastStepType: undefined,
  };

  const stepIndexMap = new Map<string, number>(workflow.steps.map((step, index) => [step.id, index]));
  const MAX_EXECUTION_STEPS = 100;
  let executionCount = 0;
  let currentStepIndex = 0;
  let currentStep: WorkflowStep | undefined = workflow.steps[currentStepIndex];
  let wasJumped = false;

  while (currentStep && executionCount < MAX_EXECUTION_STEPS) {
    executionCount++;
    let nextStepId: string | undefined;

    nextStepId = await executeStepByType(
      currentStep, workflow, source, defaultBranch, context, sessionIds, skippedSteps, notifications,
    );

    if (!nextStepId) {
      nextStepId = currentStep.nextStepId;
    }

    context.lastStepType = currentStep.type;

    const navigation = findNextStepIndex(stepIndexMap, nextStepId, currentStepIndex, wasJumped);
    if ("done" in navigation) {
      currentStep = undefined;
    } else {
      currentStepIndex = navigation.nextIndex;
      currentStep = workflow.steps[currentStepIndex];
      wasJumped = navigation.wasJumped;
    }
  }

  return { sessionIds, skippedSteps, notifications };
}
