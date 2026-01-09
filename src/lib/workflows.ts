import { getJulesClient, getSessionId, type Session } from "./jules-api";
import type { Workflow, WorkflowStep } from "./store";

export type StepExecutionStatus = "success" | "failed" | "skipped";

export interface StepExecution {
    stepId: string;
    type: WorkflowStep["type"];
    status: StepExecutionStatus;
    startedAt: string;
    finishedAt: string;
    output?: Record<string, unknown>;
    error?: string;
}

export interface WorkflowExecutionResult {
    workflowId: string;
    startedAt: string;
    finishedAt: string;
    stepExecutions: StepExecution[];
}

export interface WorkflowExecutionOptions {
    signal?: AbortSignal;
    sourceFallback?: {
        sourceId: string;
        branch?: string;
    };
    onSessionCreated?: (session: Session) => void;
    onNotification?: (message: string, step: WorkflowStep) => void;
}

type ConditionOperator =
    | "equals"
    | "not_equals"
    | "contains"
    | "greater_than"
    | "less_than"
    | "truthy";

interface ExecutionContext {
    lastSession?: Session;
    lastStep?: WorkflowStep;
    values: Record<string, unknown>;
}

const MAX_STEP_EXECUTIONS = 1000;

const resolveValue = (value: unknown, context: ExecutionContext) => {
    if (typeof value === "string" && value.startsWith("$")) {
        return context.values[value.slice(1)];
    }
    return value;
};

const evaluateCondition = (config: Record<string, unknown>, context: ExecutionContext) => {
    const operator = (config.operator as ConditionOperator | undefined) ?? "truthy";
    const leftValue = resolveValue(
        config.left ?? context.values.lastSessionState ?? context.values.lastStepType,
        context
    );
    const rightValue = resolveValue(config.right, context);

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
};

const delay = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        if (ms <= 0) {
            resolve();
            return;
        }

        const timer = setTimeout(resolve, ms);

        if (!signal) return;

        const handleAbort = () => {
            clearTimeout(timer);
            reject(new Error("Workflow execution aborted."));
        };

        signal.addEventListener("abort", handleAbort, { once: true });
    });

const getNextStepId = (
    step: WorkflowStep,
    orderedSteps: WorkflowStep[],
    conditionResult?: boolean
) => {
    if (step.type === "condition") {
        if (conditionResult && step.conditionTrueStepId) return step.conditionTrueStepId;
        if (!conditionResult && step.conditionFalseStepId) return step.conditionFalseStepId;
    }
    if (step.nextStepId) return step.nextStepId;

    const currentIndex = orderedSteps.findIndex((s) => s.id === step.id);
    if (currentIndex === -1) return undefined;
    return orderedSteps[currentIndex + 1]?.id;
};

export async function executeWorkflow(
    workflow: Workflow,
    options: WorkflowExecutionOptions = {}
): Promise<WorkflowExecutionResult> {
    const startedAt = new Date().toISOString();
    const stepExecutions: StepExecution[] = [];
    const stepById = new Map(workflow.steps.map((step) => [step.id, step]));
    const context: ExecutionContext = {
        values: {},
    };

    if (workflow.steps.length === 0) {
        return {
            workflowId: workflow.id,
            startedAt,
            finishedAt: new Date().toISOString(),
            stepExecutions,
        };
    }

    let currentStep: WorkflowStep | undefined = workflow.steps[0];
    let executionCount = 0;

    while (currentStep) {
        if (executionCount >= MAX_STEP_EXECUTIONS) {
            throw new Error("Workflow stopped after reaching the maximum step limit.");
        }
        executionCount += 1;

        const stepStartedAt = new Date().toISOString();
        const stepExecution: StepExecution = {
            stepId: currentStep.id,
            type: currentStep.type,
            status: "success",
            startedAt: stepStartedAt,
            finishedAt: stepStartedAt,
        };

        let nextStepId: string | undefined;

        try {
            switch (currentStep.type) {
                case "session": {
                    const client = getJulesClient();
                    if (!client) {
                        throw new Error("Missing Jules API client. Add an API key in settings.");
                    }

                    const prompt = String(currentStep.config.prompt ?? "").trim();
                    if (!prompt) {
                        throw new Error("Session steps require a prompt.");
                    }

                    const sourceId =
                        (currentStep.config.sourceId as string | undefined) ??
                        options.sourceFallback?.sourceId;
                    if (!sourceId) {
                        throw new Error(
                            "Session steps require a sourceId in the step config or a workflow fallback."
                        );
                    }

                    const branch =
                        (currentStep.config.branch as string | undefined) ??
                        options.sourceFallback?.branch;
                    const session = await client.createSession({
                        prompt,
                        title: (currentStep.config.title as string | undefined) ?? workflow.name,
                        sourceContext: {
                            source: sourceId,
                            ...(branch
                                ? { githubRepoContext: { startingBranch: branch } }
                                : {}),
                        },
                        requirePlanApproval: Boolean(currentStep.config.requirePlanApproval),
                        automationMode: currentStep.config
                            .automationMode as "AUTO_CREATE_PR" | undefined,
                    });

                    const sessionId = getSessionId(session);
                    stepExecution.output = {
                        sessionId,
                        sessionUrl: session.url,
                        sessionState: session.state,
                    };
                    context.lastSession = session;
                    context.values.lastSessionId = sessionId;
                    context.values.lastSessionState = session.state;
                    context.values.lastSessionUrl = session.url;
                    options.onSessionCreated?.(session);
                    break;
                }
                case "delay": {
                    const delaySeconds = Number(currentStep.config.delay ?? 0);
                    const delayMs = Number.isFinite(delaySeconds)
                        ? delaySeconds * 1000
                        : 0;
                    stepExecution.output = { delaySeconds };
                    await delay(delayMs, options.signal);
                    break;
                }
                case "condition": {
                    const conditionResult = evaluateCondition(
                        currentStep.config,
                        context
                    );
                    stepExecution.output = { result: conditionResult };
                    nextStepId = getNextStepId(
                        currentStep,
                        workflow.steps,
                        conditionResult
                    );
                    if (nextStepId && !stepById.has(nextStepId)) {
                        throw new Error(
                            `Workflow references missing step "${nextStepId}".`
                        );
                    }
                    stepExecution.finishedAt = new Date().toISOString();
                    stepExecutions.push(stepExecution);
                    context.lastStep = currentStep;
                    context.values.lastStepId = currentStep.id;
                    context.values.lastStepType = currentStep.type;
                    currentStep = nextStepId ? stepById.get(nextStepId) : undefined;
                    continue;
                }
                case "notification": {
                    const message = String(
                        currentStep.config.message ?? "Workflow notification"
                    );
                    stepExecution.output = { message };
                    options.onNotification?.(message, currentStep);
                    break;
                }
                default: {
                    stepExecution.status = "skipped";
                    stepExecution.output = { reason: "Unknown step type." };
                }
            }
        } catch (error) {
            stepExecution.status = "failed";
            stepExecution.error =
                error instanceof Error ? error.message : "Unknown error.";
            stepExecution.finishedAt = new Date().toISOString();
            stepExecutions.push(stepExecution);
            throw error;
        }

        stepExecution.finishedAt = new Date().toISOString();
        stepExecutions.push(stepExecution);
        context.lastStep = currentStep;
        context.values.lastStepId = currentStep.id;
        context.values.lastStepType = currentStep.type;
        nextStepId = nextStepId ?? getNextStepId(currentStep, workflow.steps);
        if (nextStepId && !stepById.has(nextStepId)) {
            throw new Error(`Workflow references missing step "${nextStepId}".`);
        }
        currentStep = nextStepId ? stepById.get(nextStepId) : undefined;
    }

    return {
        workflowId: workflow.id,
        startedAt,
        finishedAt: new Date().toISOString(),
        stepExecutions,
    };
}
