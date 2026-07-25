import type { AutomationWorkflowStepInputContract } from "@/modules/contracts/automation"

type StepRefField = "nextStepId" | "conditionTrueStepId" | "conditionFalseStepId"

export type WorkflowGraphValidationResult = {
  valid: boolean
  errors: string[]
}

const REF_FIELDS: StepRefField[] = [
  "nextStepId",
  "conditionTrueStepId",
  "conditionFalseStepId",
]

function stepLabel(step: AutomationWorkflowStepInputContract, index: number): string {
  return step.id?.trim() || `#${index + 1}`
}

function stepRefs(step: AutomationWorkflowStepInputContract): string[] {
  return REF_FIELDS.flatMap((field) => {
    const ref = step[field]
    return ref ? [ref] : []
  })
}

function findCycle(
  start: string,
  adjacency: Map<string, string[]>,
  visiting: Set<string>,
  visited: Set<string>,
  path: string[],
): string[] | null {
  if (visiting.has(start)) {
    const cycleStart = path.indexOf(start)
    return [...path.slice(cycleStart), start]
  }

  if (visited.has(start)) return null

  visiting.add(start)
  path.push(start)

  for (const next of adjacency.get(start) ?? []) {
    const cycle = findCycle(next, adjacency, visiting, visited, path)
    if (cycle) return cycle
  }

  path.pop()
  visiting.delete(start)
  visited.add(start)
  return null
}

export function validateWorkflowGraph(
  steps: readonly AutomationWorkflowStepInputContract[],
): WorkflowGraphValidationResult {
  const errors: string[] = []
  const ids = new Set<string>()
  const adjacency = new Map<string, string[]>()

  steps.forEach((step, index) => {
    const id = step.id?.trim()
    if (!id) {
      errors.push(`Step ${index + 1} is missing an id.`)
      return
    }
    if (ids.has(id)) {
      errors.push(`Duplicate step id "${id}".`)
    }
    ids.add(id)
  })

  steps.forEach((step, index) => {
    const id = step.id?.trim()
    if (!id) return

    const refs: string[] = []
    for (const field of REF_FIELDS) {
      const ref = step[field]
      if (!ref) continue
      if (!ids.has(ref)) {
        errors.push(`Step "${stepLabel(step, index)}" references missing ${field} "${ref}".`)
      } else {
        refs.push(ref)
      }
    }
    adjacency.set(id, refs)
  })

  const visiting = new Set<string>()
  const visited = new Set<string>()

  for (const id of ids) {
    const cycle = findCycle(id, adjacency, visiting, visited, [])
    if (cycle) {
      errors.push(`Workflow graph contains a cycle: ${cycle.join(" -> ")}.`)
      break
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}

export function workflowGraphNextRefs(
  step: AutomationWorkflowStepInputContract,
): string[] {
  return stepRefs(step)
}
