import type { StepConfig, Workflow, WorkflowContext, WorkflowStep } from "./types";

export function interpolate(template: string, context: WorkflowContext): string {
  // eslint-disable-next-line complexity
  return template.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
    const trimmedKey = key.trim();

    if (trimmedKey.startsWith("var.")) {
      const varName = trimmedKey.slice(4);
      return String(context.variables[varName] ?? "");
    }

    if (trimmedKey.startsWith("session.")) {
      const [, sessionKey, prop] = trimmedKey.split(".");
      const session = context.sessions[sessionKey];
      if (session && prop) {
        return String((session as unknown as Record<string, unknown>)[prop] ?? "");
      }
    }

    if (trimmedKey.startsWith("output.")) {
      const [, stepId, prop] = trimmedKey.split(".");
      const output = context.outputs[stepId] as Record<string, unknown> | undefined;
      if (output && prop) {
        return String(output[prop] ?? "");
      }
    }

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

// eslint-disable-next-line complexity
export function evaluateCondition(config: StepConfig, context: WorkflowContext): boolean {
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

function findCurrentStepIndex(
  step: WorkflowStep,
  workflow: Workflow,
  stepIndexMap?: Map<string, number>,
): number {
  if (stepIndexMap) {
    return stepIndexMap.get(step.id) ?? -1;
  }
  return workflow.steps.findIndex((s) => s.id === step.id);
}

export function getNextStepId(
  step: WorkflowStep,
  output: unknown,
  workflow: Workflow,
  stepIndexMap?: Map<string, number>
): string | null {
  if (step.type === "condition") {
    const conditionResult = (output as { result: boolean }).result;
    if (conditionResult && step.conditionTrueStepId) {
      return step.conditionTrueStepId;
    }
    if (!conditionResult && step.conditionFalseStepId) {
      return step.conditionFalseStepId;
    }
  }

  if (step.nextStepId) {
    return step.nextStepId;
  }

  const currentIndex = findCurrentStepIndex(step, workflow, stepIndexMap);

  if (currentIndex >= 0 && currentIndex < workflow.steps.length - 1) {
    return workflow.steps[currentIndex + 1].id;
  }

  return null;
}
