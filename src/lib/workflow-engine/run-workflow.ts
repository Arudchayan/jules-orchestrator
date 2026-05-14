import prisma from "@/lib/db";
import { getNextStepId } from "./context";
import { executeStep } from "./step-runner";
import type { StepConfig, Workflow, WorkflowContext, WorkflowRunOptions, WorkflowStep } from "./types";

// eslint-disable-next-line complexity
export async function executeWorkflow(
  workflow: Workflow,
  options: WorkflowRunOptions = {}
): Promise<{
  runId: string;
  status: "completed" | "failed";
  context: WorkflowContext;
}> {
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

  const run = await prisma.workflowRun.create({
    data: {
      workflowId: workflow.id,
      status: "running",
      triggeredBy: options.triggerData ? "webhook" : "manual",
      triggerData: options.triggerData ? JSON.stringify(options.triggerData) : null,
      context: JSON.stringify(context),
    },
  });

  const stepMap = new Map<string, WorkflowStep>();
  const stepIndexMap = new Map<string, number>();
  for (let i = 0; i < workflow.steps.length; i++) {
    const s = workflow.steps[i];
    stepMap.set(s.id, s);
    stepIndexMap.set(s.id, i);
  }
  }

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

      const nextStepId = getNextStepId(currentStep, output, workflow, stepIndexMap);
      currentStep = nextStepId ? stepMap.get(nextStepId) : undefined;
    }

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

export async function triggerWorkflow(
  workflowId: string,
  triggerData?: Record<string, unknown>,
  options?: Omit<WorkflowRunOptions, "triggerData">
): Promise<{
  runId: string;
  status: "completed" | "failed";
  context: WorkflowContext;
}> {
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
