import { toast } from "sonner";
import { logger } from "@/lib/logger";
import { getJulesClient, getSessionId, type Source } from "../jules-api";
import type { Workflow, WorkflowStep } from "./types";
import type { WorkflowRunResult } from "./app-state-types";

export type RunWorkflowSnapshot = {
  workflows: Workflow[];
  sources: Source[];
};

type StepContext = {
  lastSessionId?: string;
  lastSessionState?: string;
  lastStepType?: string;
};

type RunState = {
  sessionIds: string[];
  skippedSteps: { id: string; type: WorkflowStep["type"]; reason: string }[];
  notifications: string[];
};

async function executeSessionStep(
  currentStep: WorkflowStep,
  client: NonNullable<ReturnType<typeof getJulesClient>>,
  workflow: Workflow,
  source: Source,
  defaultBranch: string,
  context: StepContext,
  sessionIds: string[],
  skippedSteps: { id: string; type: WorkflowStep["type"]; reason: string }[],
): Promise<void> {
  const prompt = typeof currentStep.config.prompt === "string" ? currentStep.config.prompt.trim() : "";
  if (!prompt) {
    skippedSteps.push({ id: currentStep.id, type: currentStep.type, reason: "Missing prompt template." });
    return;
  }
  const sourceOverride = typeof currentStep.config.source === "string" ? currentStep.config.source : source.name;
  const branchOverride = typeof currentStep.config.branch === "string" ? currentStep.config.branch : defaultBranch;
  try {
    const session = await client.createSession({
      prompt,
      title: workflow.name,
      sourceContext: { source: sourceOverride, githubRepoContext: { startingBranch: branchOverride } },
      requirePlanApproval: true,
    });
    const sid = getSessionId(session);
    sessionIds.push(sid);
    context.lastSessionId = sid;
    context.lastSessionState = session.state;
  } catch (error) {
    logger.error({ error }, "Session creation failed");
    skippedSteps.push({
      id: currentStep.id,
      type: currentStep.type,
      reason: "Session creation failed: " + (error instanceof Error ? error.message : String(error)),
    });
  }
}

function resolveLeftValue(
  left: string,
  context: { lastSessionState?: string; lastSessionId?: string; lastStepType?: string },
): string {
  if (left === "$lastSessionState") return context.lastSessionState ?? "";
  if (left === "$lastSessionId") return context.lastSessionId ?? "";
  if (left === "$lastStepType") return context.lastStepType ?? "";
  return left;
}

function evaluateNumericOp(op: string, leftValue: string, right: string): boolean | null {
  const nLeft = parseFloat(leftValue);
  const nRight = parseFloat(right || "0");
  if (isNaN(nLeft) || isNaN(nRight)) return null;
  if (op === "greater_than") return nLeft > nRight;
  if (op === "less_than") return nLeft < nRight;
  return null;
}

function evaluateCondition(
  config: Record<string, string>,
  context: { lastSessionState?: string; lastSessionId?: string; lastStepType?: string },
): boolean {
  const { left, operator, right } = config;
  const leftValue = resolveLeftValue(left, context);
  const op = operator || "truthy";
  if (op === "truthy") return !!leftValue;
  if (!leftValue) return false;
  if (op === "equals") return leftValue === right;
  if (op === "not_equals") return leftValue !== right;
  if (op === "contains") return leftValue.includes(right || "");
  return evaluateNumericOp(op, leftValue, right) ?? false;
}

async function executeDelayStep(delay: number): Promise<void> {
  if (!Number.isFinite(delay) || delay <= 0) return;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, delay * 1000);
    timer.unref?.();
  });
}

async function resolveSource(client: NonNullable<ReturnType<typeof getJulesClient>>, source: Source | undefined) {
  if (source) return source;
  const sourceResponse = await client.listSources(1);
  return sourceResponse.sources?.[0];
}

function findWorkflowById(workflows: Workflow[], workflowId: string) {
  for (const item of workflows) {
    if (item.id === workflowId) return item;
  }
}

async function dispatchStep(
  step: WorkflowStep,
  client: NonNullable<ReturnType<typeof getJulesClient>>,
  workflow: Workflow,
  source: Source,
  defaultBranch: string,
  context: StepContext,
  state: RunState,
): Promise<string | undefined> {
  if (step.type === "session") {
    await executeSessionStep(step, client, workflow, source, defaultBranch, context, state.sessionIds, state.skippedSteps);
  } else if (step.type === "delay") {
    await executeDelayStep(Number(step.config.delay));
  } else if (step.type === "notification") {
    const message = typeof step.config.message === "string" ? step.config.message : "";
    if (message) {
      toast.info(message, { description: `Workflow: ${workflow.name}` });
      state.notifications.push(message);
    }
  } else if (step.type === "condition") {
    return evaluateCondition(step.config as Record<string, string>, context)
      ? step.conditionTrueStepId
      : step.conditionFalseStepId;
  } else {
    state.skippedSteps.push({ id: step.id, type: step.type, reason: "Step type not supported." });
  }
  return undefined;
}

function advanceToNextStep(
  nextStepId: string | undefined,
  wasJumped: boolean,
  currentStep: WorkflowStep,
  stepIndexMap: Map<string, number>,
  steps: WorkflowStep[],
  currentStepIndex: number,
): { nextStep: WorkflowStep | undefined; nextIndex: number; jumped: boolean } {
  const resolvedId = nextStepId ?? currentStep.nextStepId;
  if (resolvedId) {
    const nextIdx = stepIndexMap.get(resolvedId);
    if (nextIdx !== undefined) {
      return { nextStep: steps[nextIdx], nextIndex: nextIdx, jumped: true };
    }
    return { nextStep: undefined, nextIndex: currentStepIndex, jumped: true };
  }
  if (!wasJumped) {
    return { nextStep: steps[currentStepIndex + 1], nextIndex: currentStepIndex + 1, jumped: false };
  }
  return { nextStep: undefined, nextIndex: currentStepIndex, jumped: false };
}

/**
 * Runs a persisted workflow against the Jules API (session steps, delays, conditions, notifications).
 */
export async function executeRunWorkflow(
  snapshot: RunWorkflowSnapshot,
  workflowId: string,
): Promise<WorkflowRunResult> {
  const workflow = findWorkflowById(snapshot.workflows, workflowId);
  if (!workflow) throw new Error("Workflow not found.");
  if (workflow.steps.length === 0) throw new Error("Add at least one step before running this workflow.");

  const client = getJulesClient();
  if (!client) throw new Error("Set your Jules API key in Settings before running workflows.");

  const source = await resolveSource(client, snapshot.sources[0]);
  if (!source) throw new Error("No repositories available. Connect one in Settings.");

  const defaultBranch = source.githubRepo?.defaultBranch?.displayName || "main";
  const state: RunState = { sessionIds: [], skippedSteps: [], notifications: [] };
  const context: StepContext = {};
  const stepIndexMap = new Map(workflow.steps.map((step, index) => [step.id, index]));
  const MAX_EXECUTION_STEPS = 100;
  let executionCount = 0;
  let currentStepIndex = 0;
  let currentStep: WorkflowStep | undefined = workflow.steps[currentStepIndex];
  let wasJumped = false;

  while (currentStep && executionCount < MAX_EXECUTION_STEPS) {
    executionCount++;
    const nextStepId = await dispatchStep(currentStep, client, workflow, source, defaultBranch, context, state);
    context.lastStepType = currentStep.type;
    const result = advanceToNextStep(nextStepId, wasJumped, currentStep, stepIndexMap, workflow.steps, currentStepIndex);
    currentStep = result.nextStep;
    currentStepIndex = result.nextIndex;
    wasJumped = result.jumped;
  }

  return state;
}
