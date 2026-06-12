import type { Workflow, WorkflowStep } from "./store/types";

/** Stable key for step graph connectivity — ignores names, config, and layout. */
export function workflowTopologyKey(steps: WorkflowStep[]): string {
  return steps
    .map(
      (step) =>
        `${step.id}:${step.type}:${step.nextStepId ?? ""}:${step.conditionTrueStepId ?? ""}:${step.conditionFalseStepId ?? ""}`,
    )
    .join("|");
}

export function workflowTopologyUnchanged(
  current: Workflow,
  updates: Partial<Workflow>,
): boolean {
  if (!updates.steps) return true;
  return workflowTopologyKey(current.steps) === workflowTopologyKey(updates.steps);
}
