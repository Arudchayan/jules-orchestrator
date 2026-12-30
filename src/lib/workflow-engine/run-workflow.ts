import { parseJsonObject } from "@/modules/automation/api-helpers";
import prisma from "@/lib/db";
import { ApprovalRequiredError } from "./approval";
import { getNextStepId } from "./context";
import { parseWorkflowContext } from "./context-parser";
import { executeStep } from "./step-runner";
import type {
  StepConfig,
  Workflow,
  WorkflowContext,
  WorkflowRunOptions,
  WorkflowStep,
} from "./types";

type WorkflowStepRecord = {
  id: string;
  type: string;
  name: string | null;
  config: string;
  nextStepId: string | null;
  conditionTrueStepId: string | null;
  conditionFalseStepId: string | null;
};

type WorkflowRunRecord = {
  id: string;
  status: string;
  context: string | null;
  workflow: {
    id: string;
    name: string;
    userId: string | null;
    steps: WorkflowStepRecord[];
  };
};

type WorkflowRunResult = {
  runId: string;
  status: "completed" | "failed" | "paused";
  context: WorkflowContext;
};

const terminalStatuses = new Set(["completed", "failed", "cancelled"]);

function parseStepConfig(raw: string): StepConfig {
  return parseJsonObject(raw) as StepConfig;
}

function buildWorkflowFromRecord(record: WorkflowRunRecord["workflow"]): Workflow {
  return {
    id: record.id,
    name: record.name,
    steps: record.steps.map((step) => ({
      id: step.id,
      type: step.type as WorkflowStep["type"],
      name: step.name || undefined,
      config: parseStepConfig(step.config),
      nextStepId: step.nextStepId || undefined,
      conditionTrueStepId: step.conditionTrueStepId || undefined,
      conditionFalseStepId: step.conditionFalseStepId || undefined,
    })),
  };
}

function buildContextFromRun(run: WorkflowRunRecord): WorkflowContext {
  const parsedContext = parseWorkflowContext(run.context);
  return {
    ...parsedContext,
    variables: {
      workflowId: run.workflow.id,
      workflowName: run.workflow.name,
      ...parsedContext.variables,
    },
  };
}

function resolveStartStep(
  workflow: Workflow,
  context: WorkflowContext,
  stepMap: Map<string, WorkflowStep>,
  stepIndexMap: Map<string, number>,
): WorkflowStep | undefined {
  let currentStep: WorkflowStep | undefined = workflow.steps[0];

  while (currentStep && context.outputs[currentStep.id] !== undefined) {
    const nextStepId = getNextStepId(
      currentStep,
      context.outputs[currentStep.id],
      workflow,
      stepIndexMap,
    );
    currentStep = nextStepId ? stepMap.get(nextStepId) : undefined;
  }

  return currentStep;
}

async function executeWorkflowSteps(
  workflow: Workflow,
  context: WorkflowContext,
  runId: string,
  options: WorkflowRunOptions,
): Promise<WorkflowRunResult> {
  const stepMap = new Map<string, WorkflowStep>();
  const stepIndexMap = new Map<string, number>();
  for (let i = 0; i < workflow.steps.length; i++) {
    const s = workflow.steps[i];
    stepMap.set(s.id, s);
    stepIndexMap.set(s.id, i);
  }

  try {
    if (workflow.steps.length === 0) {
      await prisma.workflowRun.update({
        where: { id: runId },
        data: {
          status: "completed",
          completedAt: new Date(),
          context: JSON.stringify(context),
        },
      });
      return { runId, status: "completed", context };
    }

    let currentStep = resolveStartStep(workflow, context, stepMap, stepIndexMap);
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

      const output = await executeStep(currentStep, workflow, context, runId, options);

      const nextStepId = getNextStepId(currentStep, output, workflow, stepIndexMap);
      currentStep = nextStepId ? stepMap.get(nextStepId) : undefined;
    }

    await prisma.workflowRun.update({
      where: { id: runId },
      data: {
        status: "completed",
        completedAt: new Date(),
        context: JSON.stringify(context),
      },
    });

    return { runId, status: "completed", context };
  } catch (error) {
    if (error instanceof ApprovalRequiredError) {
      await prisma.workflowRun.update({
        where: { id: runId },
        data: {
          status: "paused",
          completedAt: null,
          error: null,
          context: JSON.stringify(context),
        },
      });
      return { runId, status: "paused", context };
    }

    const errorMessage = error instanceof Error ? error.message : "Unknown error";

    await prisma.workflowRun.update({
      where: { id: runId },
      data: {
        status: "failed",
        completedAt: new Date(),
        error: errorMessage,
        context: JSON.stringify(context),
      },
    });

    return { runId, status: "failed", context };
  }
}

export async function executeWorkflow(
  workflow: Workflow,
  options: WorkflowRunOptions = {}
): Promise<WorkflowRunResult> {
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

  return executeWorkflowSteps(workflow, context, run.id, options);
}

export async function executeWorkflowRun(
  runId: string,
  options: WorkflowRunOptions = {},
): Promise<WorkflowRunResult> {
  const run = await prisma.workflowRun.findUnique({
    where: { id: runId },
    include: {
      workflow: {
        select: {
          id: true,
          name: true,
          userId: true,
          steps: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              type: true,
              name: true,
              config: true,
              nextStepId: true,
              conditionTrueStepId: true,
              conditionFalseStepId: true,
            },
          },
        },
      },
    },
  }) as WorkflowRunRecord | null;

  if (!run) {
    throw new Error("Workflow run not found");
  }

  const context = buildContextFromRun(run);
  if (terminalStatuses.has(run.status)) {
    return {
      runId,
      status: run.status === "completed" ? "completed" : "failed",
      context,
    };
  }

  await prisma.workflowRun.update({
    where: { id: runId },
    data: { status: "running", error: null },
  });

  return executeWorkflowSteps(buildWorkflowFromRecord(run.workflow), context, runId, {
    ...options,
    // Owner whose vaulted server key session steps should use on the server.
    julesUserId: options.julesUserId ?? run.workflow.userId,
  });
}
