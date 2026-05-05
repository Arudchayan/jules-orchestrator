import type { StepConfig, Workflow, WorkflowContext, WorkflowStep } from "./types";

function resolveVarKey(varName: string, context: WorkflowContext): string {
  return String(context.variables[varName] ?? "");
}

function resolveSessionKey(sessionKey: string, prop: string, context: WorkflowContext): string {
  const session = context.sessions[sessionKey];
  return session && prop ? String((session as unknown as Record<string, unknown>)[prop] ?? "") : "";
}

function resolveOutputKey(stepId: string, prop: string, context: WorkflowContext): string {
  const output = context.outputs[stepId] as Record<string, unknown> | undefined;
  return output && prop ? String(output[prop] ?? "") : "";
}

function resolveTemplateKey(trimmedKey: string, context: WorkflowContext): string {
  if (trimmedKey.startsWith("var.")) return resolveVarKey(trimmedKey.slice(4), context);
  if (trimmedKey.startsWith("session.")) {
    const [, sessionKey, prop] = trimmedKey.split(".");
    return resolveSessionKey(sessionKey, prop, context);
  }
  if (trimmedKey.startsWith("output.")) {
    const [, stepId, prop] = trimmedKey.split(".");
    return resolveOutputKey(stepId, prop, context);
  }
  if (context.variables[trimmedKey] !== undefined) return String(context.variables[trimmedKey]);
  return "";
}

export function interpolate(template: string, context: WorkflowContext): string {
  return template.replace(/\{\{([^}]+)\}\}/g, (_, key) =>
    resolveTemplateKey(key.trim(), context)
  );
}

export function resolveValue(value: unknown, context: WorkflowContext): unknown {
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

export function getNextStepId(
  step: WorkflowStep,
  output: unknown,
  workflow: Workflow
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

  const currentIndex = workflow.steps.findIndex((s) => s.id === step.id);

  if (currentIndex >= 0 && currentIndex < workflow.steps.length - 1) {
    return workflow.steps[currentIndex + 1].id;
  }

  return null;
}
