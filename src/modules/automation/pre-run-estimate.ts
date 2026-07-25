const STEP_PRIOR_SECONDS: Record<string, number> = {
  create_session: 900,
  session: 900,
  wait_state: 300,
  delay: 300,
  notify: 10,
  notification: 10,
  condition: 5,
  approval: 120,
}

export function estimateWorkflowRunSeconds(
  steps: readonly { type: string; parallelGroupId?: string | null; waitForAll?: boolean }[],
): number {
  if (steps.length === 0) return 0

  const serialSeconds = steps
    .filter((step) => !step.parallelGroupId)
    .reduce((total, step) => total + (STEP_PRIOR_SECONDS[step.type] ?? 60), 0)

  const parallelGroups = new Map<string, number[]>()
  for (const step of steps) {
    if (!step.parallelGroupId) continue
    const current = parallelGroups.get(step.parallelGroupId) ?? []
    current.push(STEP_PRIOR_SECONDS[step.type] ?? 60)
    parallelGroups.set(step.parallelGroupId, current)
  }

  let parallelSeconds = 0
  for (const durations of parallelGroups.values()) {
    parallelSeconds += Math.max(...durations)
  }

  return serialSeconds + parallelSeconds
}

export function formatWorkflowRunEstimate(seconds: number): string {
  if (seconds <= 0) return "no step runtime estimate"
  if (seconds < 60) return `${seconds}s estimate`
  return `${Math.round(seconds / 60)}m estimate`
}
