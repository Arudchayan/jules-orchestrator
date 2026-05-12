import { getJulesClient, getSessionId, type Session } from "./jules-api";
import type { Workflow, WorkflowStep } from "./store";

type StepExecutionStatus = "success" | "failed" | "skipped";

interface StepExecution {
    stepId: string;
    type: WorkflowStep["type"];
    status: StepExecutionStatus;
    startedAt: string;
    finishedAt: string;
    output?: Record<string, unknown>;
    error?: string;
}

interface WorkflowExecutionResult {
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

const conditionOperatorEvaluators: Record<ConditionOperator, (l: unknown, r: unknown) => boolean> = {
    equals: (l, r) => l === r,
    not_equals: (l, r) => l !== r,
    contains: (l, r) => {
        if (typeof l === "string" && typeof r === "string") return l.includes(r);
        if (Array.isArray(l)) return l.includes(r);
        return false;
    },
    greater_than: (l, r) => Number(l) > Number(r),
    less_than: (l, r) => Number(l) < Number(r),
    truthy: (l) => Boolean(l),
};

const evaluateCondition = (config: Record<string, unknown>, context: ExecutionContext) => {
    const operator = (config.operator as ConditionOperator | undefined) ?? "truthy";
    const leftValue = resolveValue(
        config.left ?? context.values.lastSessionState ?? context.values.lastStepType,
        context
    );
    const rightValue = resolveValue(config.right, context);

    const evaluator = conditionOperatorEvaluators[operator] || conditionOperatorEvaluators.truthy;
    return evaluator(leftValue, rightValue);
};

const delay = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        if (ms <= 0) {
            resolve();
            return;
        }

        const timer = setTimeout(resolve, ms);
        timer.unref?.();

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
    conditionResult?: boolean,
    stepIndexById?: Map<string, number>
) => {
    if (step.type === "condition") {
        if (conditionResult && step.conditionTrueStepId) return step.conditionTrueStepId;
        if (!conditionResult && step.conditionFalseStepId) return step.conditionFalseStepId;
    }
    if (step.nextStepId) return step.nextStepId;

    let currentIndex = -1;
    if (stepIndexById) {
        const index = stepIndexById.get(step.id);
        if (index !== undefined) {
            currentIndex = index;
        }
    } else {
        for (let i = 0; i < orderedSteps.length; i++) {
            if (orderedSteps[i].id === step.id) {
                currentIndex = i;
                break;
            }
        }
    }

    if (currentIndex === -1) return undefined;
    return orderedSteps[currentIndex + 1]?.id;
};

function createSessionContextOptionsLegacy(step: WorkflowStep, workflowName: string, options: WorkflowExecutionOptions) {
    const prompt = String(step.config.prompt ?? "").trim();
    if (!prompt) {
        throw new Error("Session steps require a prompt.");
    }

    const sourceId = (step.config.sourceId as string | undefined) ?? options.sourceFallback?.sourceId;
    if (!sourceId) {
        throw new Error("Session steps require a sourceId in the step config or a workflow fallback.");
    }

    const branch = (step.config.branch as string | undefined) ?? options.sourceFallback?.branch;
    return { prompt, title: (step.config.title as string | undefined) ?? workflowName, sourceId, branch };
}

async function executeSessionStep(
    step: WorkflowStep,
    workflowName: string,
    options: WorkflowExecutionOptions,
    context: ExecutionContext,
    stepExecution: StepExecution
) {
    const client = getJulesClient();
    if (!client) {
        throw new Error("Missing Jules API client. Add an API key in settings.");
    }

    const { prompt, title, sourceId, branch } = createSessionContextOptionsLegacy(step, workflowName, options);

    const session = await client.createSession({
        prompt,
        title,
        sourceContext: {
            source: sourceId,
            ...(branch ? { githubRepoContext: { startingBranch: branch } } : {}),
        },
        requirePlanApproval: Boolean(step.config.requirePlanApproval),
        automationMode: step.config.automationMode as "AUTO_CREATE_PR" | undefined,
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
}

async function executeDelayStep(
    step: WorkflowStep,
    options: WorkflowExecutionOptions,
    stepExecution: StepExecution
) {
    const delaySeconds = Number(step.config.delay ?? 0);
    const delayMs = Number.isFinite(delaySeconds) ? delaySeconds * 1000 : 0;
    stepExecution.output = { delaySeconds };
    await delay(delayMs, options.signal);
}

function executeNotificationStep(
    step: WorkflowStep,
    options: WorkflowExecutionOptions,
    stepExecution: StepExecution
) {
    const message = String(step.config.message ?? "Workflow notification");
    stepExecution.output = { message };
    options.onNotification?.(message, step);
}

async function processStepExecution(
    currentStep: WorkflowStep,
    workflow: Workflow,
    options: WorkflowExecutionOptions,
    context: ExecutionContext,
    stepExecution: StepExecution,
    stepById: Map<string, WorkflowStep>,
    stepExecutions: StepExecution[],
    stepIndexById: Map<string, number>
): Promise<WorkflowStep | undefined> {
    let nextStepId: string | undefined;

    try {
        switch (currentStep.type) {
            case "session":
                await executeSessionStep(currentStep, workflow.name, options, context, stepExecution);
                break;
            case "delay":
                await executeDelayStep(currentStep, options, stepExecution);
                break;
            case "condition": {
                const conditionResult = evaluateCondition(currentStep.config, context);
                stepExecution.output = { result: conditionResult };
                nextStepId = getNextStepId(currentStep, workflow.steps, conditionResult, stepIndexById);
                if (nextStepId && !stepById.has(nextStepId)) {
                    throw new Error(`Workflow references missing step "${nextStepId}".`);
                }
                stepExecution.finishedAt = new Date().toISOString();
                stepExecutions.push(stepExecution);
                context.lastStep = currentStep;
                context.values.lastStepId = currentStep.id;
                context.values.lastStepType = currentStep.type;
                return nextStepId ? stepById.get(nextStepId) : undefined;
            }
            case "notification":
                executeNotificationStep(currentStep, options, stepExecution);
                break;
            default:
                stepExecution.status = "skipped";
                stepExecution.output = { reason: "Unknown step type." };
        }
    } catch (error) {
        stepExecution.status = "failed";
        stepExecution.error = error instanceof Error ? error.message : "Unknown error.";
        stepExecution.finishedAt = new Date().toISOString();
        stepExecutions.push(stepExecution);
        throw error;
    }

    stepExecution.finishedAt = new Date().toISOString();
    stepExecutions.push(stepExecution);
    context.lastStep = currentStep;
    context.values.lastStepId = currentStep.id;
    context.values.lastStepType = currentStep.type;
    nextStepId = nextStepId ?? getNextStepId(currentStep, workflow.steps, undefined, stepIndexById);
    if (nextStepId && !stepById.has(nextStepId)) {
        throw new Error(`Workflow references missing step "${nextStepId}".`);
    }
    return nextStepId ? stepById.get(nextStepId) : undefined;
}

async function runLegacyWorkflowLoop(
    workflow: Workflow,
    options: WorkflowExecutionOptions,
    context: ExecutionContext,
    stepExecutions: StepExecution[],
    stepById: Map<string, WorkflowStep>,
    stepIndexById: Map<string, number>
) {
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

        currentStep = await processStepExecution(
            currentStep,
            workflow,
            options,
            context,
            stepExecution,
            stepById,
            stepExecutions,
            stepIndexById
        );
    }
}

export async function executeWorkflow(
    workflow: Workflow,
    options: WorkflowExecutionOptions = {}
): Promise<WorkflowExecutionResult> {
    const startedAt = new Date().toISOString();
    const stepExecutions: StepExecution[] = [];
    const stepById = new Map<string, WorkflowStep>();
    const stepIndexById = new Map<string, number>();
    for (let i = 0; i < workflow.steps.length; i++) {
        const step = workflow.steps[i];
        stepById.set(step.id, step);
        stepIndexById.set(step.id, i);
    }
    const context: ExecutionContext = {
        values: {},
    };

    if (workflow.steps.length > 0) {
        await runLegacyWorkflowLoop(workflow, options, context, stepExecutions, stepById, stepIndexById);
    }

    return {
        workflowId: workflow.id,
        startedAt,
        finishedAt: new Date().toISOString(),
        stepExecutions,
    };
}
