import { toast } from "sonner";
import { getJulesClient, getSessionId, type Source } from "../jules-api";
import type { Workflow, WorkflowStep } from "./types";
import type { WorkflowRunResult } from "./app-state-types";

export type RunWorkflowSnapshot = {
  workflows: Workflow[];
  sources: Source[];
};

/**
 * Runs a persisted workflow against the Jules API (session steps, delays, conditions, notifications).
 */
// eslint-disable-next-line complexity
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

  const context = {
    lastSessionId: undefined as string | undefined,
    lastSessionState: undefined as string | undefined,
    lastStepType: undefined as string | undefined,
  };

  const stepIndexMap = new Map(workflow.steps.map((step, index) => [step.id, index]));
  const MAX_EXECUTION_STEPS = 100;
  let executionCount = 0;
  let currentStepIndex = 0;
  let currentStep: WorkflowStep | undefined = workflow.steps[currentStepIndex];
  let wasJumped = false;

  while (currentStep && executionCount < MAX_EXECUTION_STEPS) {
    executionCount++;
    let nextStepId: string | undefined;

    if (currentStep.type === "session") {
      const prompt = typeof currentStep.config.prompt === "string" ? currentStep.config.prompt.trim() : "";
      if (!prompt) {
        skippedSteps.push({
          id: currentStep.id,
          type: currentStep.type,
          reason: "Missing prompt template.",
        });
      } else {
        const sourceOverride =
          typeof currentStep.config.source === "string" ? currentStep.config.source : source.name;
        const branchOverride =
          typeof currentStep.config.branch === "string" ? currentStep.config.branch : defaultBranch;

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
      }
    } else if (currentStep.type === "delay") {
      const delay = Number(currentStep.config.delay);
      if (Number.isFinite(delay) && delay > 0) {
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, delay * 1000);
          timer.unref?.();
        });
      }
    } else if (currentStep.type === "notification") {
      const message = typeof currentStep.config.message === "string" ? currentStep.config.message : "";
      if (message) {
        toast.info(message, {
          description: `Workflow: ${workflow.name}`,
        });
        notifications.push(message);
      }
    } else if (currentStep.type === "condition") {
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

      nextStepId = isTrue ? currentStep.conditionTrueStepId : currentStep.conditionFalseStepId;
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

    if (nextStepId) {
      const nextStepIndex = stepIndexMap.get(nextStepId);
      if (nextStepIndex !== undefined) {
        currentStepIndex = nextStepIndex;
        currentStep = workflow.steps[currentStepIndex];
      } else {
        currentStep = undefined;
      }
      wasJumped = true;
    } else if (!wasJumped) {
      currentStepIndex += 1;
      currentStep = workflow.steps[currentStepIndex];
    } else {
      currentStep = undefined;
    }
  }

  return { sessionIds, skippedSteps, notifications };
}
