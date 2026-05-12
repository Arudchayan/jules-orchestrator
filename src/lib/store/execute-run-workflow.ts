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

function handleConditionStep(
  currentStep: WorkflowStep,
  context: StepContext,
): string | undefined {
  const { left, operator, right } = currentStep.config as Record<string, string>;
  let leftValue = left;

  if (left === "$lastSessionState") leftValue = context.lastSessionState || "";
  else if (left === "$lastSessionId") leftValue = context.lastSessionId || "";
  else if (left === "$lastStepType") leftValue = context.lastStepType || "";

  let isTrue = false;
  const op = operator || "truthy";

  if (op === "truthy") isTrue = !!leftValue;
  else if (!leftValue) isTrue = false;
  else if (op === "equals") isTrue = leftValue === right;
  else if (op === "not_equals") isTrue = leftValue !== right;
  else if (op === "contains") isTrue = String(leftValue).includes(right || "");
  else {
    const nLeft = parseFloat(leftValue);
    const nRight = parseFloat(right || "0");
    if (!isNaN(nLeft) && !isNaN(nRight)) {
      if (op === "greater_than") isTrue = nLeft > nRight;
      if (op === "less_than") isTrue = nLeft < nRight;
    }
  }

  return isTrue ? currentStep.conditionTrueStepId : currentStep.conditionFalseStepId;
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

/**
 * Runs a persisted workflow against the Jules API (session steps, delays, conditions, notifications).
 */
export async function executeRunWorkflow(
  snapshot: RunWorkflowSnapshot,
  workflowId: string,
): Promise<WorkflowRunResult> {
  let workflow;
  for (const item of snapshot.workflows) {
    if (item.id === workflowId) {
      workflow = item;
      break;
    }
  }

  if (!workflow) {
    throw new Error("Workflow not found.");
  }
  if (workflow.steps.length === 0) {
    throw new Error("Add at least one step before running this workflow.");
  }

  const client = getJulesClient();
  if (!client) {
    throw new Error("Set your Jules API key in Settings before running workflows.");
  }

  let source = snapshot.sources[0];
  if (!source) {
    const sourceResponse = await client.listSources(1);
    source = sourceResponse.sources?.[0];
  }

  if (!source) {
    throw new Error("No repositories available. Connect one in Settings.");
  }

  const defaultBranch = source.githubRepo?.defaultBranch?.displayName || "main";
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

    if (currentStep.type === "session") {
      nextStepId = await handleSessionStep(
        currentStep, workflow, source, defaultBranch, context, sessionIds, skippedSteps,
      );
    } else if (currentStep.type === "delay") {
      nextStepId = await handleDelayStep(currentStep);
    } else if (currentStep.type === "notification") {
      nextStepId = handleNotificationStep(currentStep, workflow, notifications);
    } else if (currentStep.type === "condition") {
      nextStepId = handleConditionStep(currentStep, context);
    } else {
      skippedSteps.push({
        id: currentStep.id,
        type: currentStep.type,
        reason: "Step type not supported.",
      });
    }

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
