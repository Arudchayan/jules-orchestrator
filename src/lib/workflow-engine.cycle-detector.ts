import type { Workflow, WorkflowStep } from "./workflow-engine/types";

export function hasCycles(workflow: Workflow): boolean {
  if (!workflow.steps || workflow.steps.length === 0) {
    return false;
  }

  // Create an adjacency list
  const adjList = new Map<string, string[]>(
    workflow.steps.map((step, currentIndex) => {
      const neighbors: string[] = [];
      if (step.type === "condition") {
        if (step.conditionTrueStepId) neighbors.push(step.conditionTrueStepId);
        if (step.conditionFalseStepId) neighbors.push(step.conditionFalseStepId);
      } else {
        if (step.nextStepId) {
          neighbors.push(step.nextStepId);
        } else {
          // default to next step in order
          if (currentIndex >= 0 && currentIndex < workflow.steps.length - 1) {
            neighbors.push(workflow.steps[currentIndex + 1].id);
          }
        }
      }
      return [step.id, neighbors];
    })
  );

  const visited = new Set<string>();
  const recursionStack = new Set<string>();

  function dfs(node: string): boolean {
    visited.add(node);
    recursionStack.add(node);

    const neighbors = adjList.get(node) || [];
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        if (dfs(neighbor)) return true;
      } else if (recursionStack.has(neighbor)) {
        return true; // Cycle detected
      }
    }

    recursionStack.delete(node);
    return false;
  }

  // Start DFS from the first step (or test all nodes for disconnected components)
  for (const step of workflow.steps) {
    if (!visited.has(step.id)) {
      if (dfs(step.id)) {
        return true;
      }
    }
  }

  return false;
}
