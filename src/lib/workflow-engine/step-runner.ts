import { setTimeout as delayTimer } from "timers/promises";
import prisma from "@/lib/db";
import { calculateBackoff } from "../integrations/utils";
import { ApprovalRequiredError } from "./approval";
import { evaluateCondition } from "./context";
import {
  executeApprovalStep,
  executeDelayStep,
  executeNotificationStep,
  executeSessionStep,
  executeWebhookStep,
  executeAgentGroupStep,
} from "./step-handlers";
import type { Workflow, WorkflowContext, WorkflowRunOptions, WorkflowStep } from "./types";

async function delayWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  try {
    await delayTimer(ms, undefined, { signal });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Workflow aborted");
    }
    throw err;
  }
}

async function executeParallelStep(
  step: WorkflowStep,
  workflow: Workflow,
  context: WorkflowContext,
  runId: string,
  options: WorkflowRunOptions,
  executeStepFn: (
    step: WorkflowStep,
    workflow: Workflow,
    context: WorkflowContext,
    runId: string,
    options: WorkflowRunOptions
  ) => Promise<unknown>
): Promise<{ results: Record<string, unknown> }> {
  const parallelStepIds = step.config.parallelSteps ?? [];
  const stepMap = new Map<string, WorkflowStep>();
  for (const s of workflow.steps) {
    stepMap.set(s.id, s);
  }

  const promises = parallelStepIds.map(async (stepId) => {
    const parallelStep = stepMap.get(stepId);
    if (!parallelStep) {
      return { stepId, error: "Step not found" };
    }

    try {
      const result = await executeStepFn(parallelStep, workflow, context, runId, options);
      return { stepId, result };
    } catch (error) {
      return { stepId, error: error instanceof Error ? error.message : "Unknown error" };
    }
  });

  const results = await Promise.all(promises);

  const output: Record<string, unknown> = {};
  const failureErrors: string[] = [];

  for (const { stepId, result, error } of results) {
    output[stepId] = error ? { error } : result;
    if (error) {
      failureErrors.push(String(error));
    }
  }

  if (failureErrors.length > 0 && step.config.waitForAll !== false) {
    throw new Error(`Parallel step failures: ${failureErrors.join(", ")}`);
  }

  return { results: output };
}

async function executeStepWithRetry(
  step: WorkflowStep,
  executor: () => Promise<unknown>,
  options: WorkflowRunOptions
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

      if (retryPatterns.length > 0) {
        const shouldRetry = retryPatterns.some((pattern) =>
          lastError!.message.toLowerCase().includes(pattern.toLowerCase())
        );
        if (!shouldRetry) {
          throw lastError;
        }
      }

      if (attempt < maxRetries) {
        await delayWithAbort(calculateBackoff(attempt, baseDelay), options.signal);
      }
    }
  }

  throw lastError;
}

async function createStepExecution(
  runId: string,
  stepId: string,
): Promise<{ id: string }> {
  return prisma.stepExecution.create({
    data: {
      stepId,
      runId,
      status: "running",
    },
  });
}

async function updateStepExecutionSuccess(
  executionId: string,
  output: unknown,
): Promise<void> {
  await prisma.stepExecution.update({
    where: { id: executionId },
    data: {
      status: "success",
      completedAt: new Date(),
      output: JSON.stringify(output),
    },
  });
}

async function updateStepExecutionFailed(
  executionId: string,
  errorMessage: string,
): Promise<void> {
  await prisma.stepExecution.update({
    where: { id: executionId },
    data: {
      status: "failed",
      completedAt: new Date(),
      error: errorMessage,
    },
  });
}

function createStepExecutor(
  step: WorkflowStep,
  workflow: Workflow,
  context: WorkflowContext,
  runId: string,
  options: WorkflowRunOptions,
  executeStepFn: typeof executeStep,
): () => Promise<unknown> {
  return async () => {
    switch (step.type) {
      case "create_session":
      case "session":
        return executeSessionStep(step, context, runId, options);
      case "wait_state":
      case "delay":
        return executeDelayStep(step, context, options);
      case "notify":
      case "notification":
        return executeNotificationStep(step, context);
      case "approval":
        return executeApprovalStep(step, context, runId, options);
      case "webhook":
        return executeWebhookStep(step, context);
      case "agent_group":
        return executeAgentGroupStep(step, context);
      case "parallel":
        return executeParallelStep(step, workflow, context, runId, options, executeStepFn);
      case "condition":
        return { result: evaluateCondition(step.config, context) };
      default:
        throw new Error(`Unknown step type: ${step.type}`);
    }
  };
}

export async function executeStep(
  step: WorkflowStep,
  workflow: Workflow,
  context: WorkflowContext,
  runId: string,
  options: WorkflowRunOptions
): Promise<unknown> {
  options.onStepStart?.(step.id, step.type);

  const execution = await createStepExecution(runId, step.id);

  try {
    const executor = createStepExecutor(step, workflow, context, runId, options, executeStep);

    let output: unknown;
    if (step.type === "retry" || step.config.maxRetries) {
      output = await executeStepWithRetry(step, executor, options);
    } else {
      output = await executor();
    }

    context.outputs[step.id] = output;

    await updateStepExecutionSuccess(execution.id, output);

    options.onStepComplete?.(step.id, output);

    return output;
  } catch (error) {
    if (error instanceof ApprovalRequiredError) {
      context.pendingApproval = {
        stepId: step.id,
        message: error.prompt,
        requestedAt: new Date().toISOString(),
      };

      await prisma.stepExecution.update({
        where: { id: execution.id },
        data: {
          status: "waiting_approval",
          output: JSON.stringify({ message: error.prompt }),
        },
      });

      options.onApprovalRequired?.(step.id, runId);
      throw error;
    }

    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    context.errors.push(`Step ${step.id}: ${errorMessage}`);

    await updateStepExecutionFailed(execution.id, errorMessage);

    options.onStepError?.(step.id, errorMessage);

    throw error;
  }
}
