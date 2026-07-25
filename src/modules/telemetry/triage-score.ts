export type TriageScoreInput = {
  state: string
  minutesWaiting: number | null
  hasPr: boolean
  repoPriority?: number
}

const AWAITING_STATES = new Set(["AWAITING_PLAN_APPROVAL", "AWAITING_USER_FEEDBACK"])
const RUNNING_STATES = new Set(["QUEUED", "PLANNING", "IN_PROGRESS", "PAUSED"])

function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 0
  return Math.max(0, Math.min(100, Math.round(score)))
}

function baseScoreForState(state: string): number {
  if (AWAITING_STATES.has(state)) return 90
  if (state === "FAILED") return 85
  if (RUNNING_STATES.has(state)) return 45
  if (state === "COMPLETED") return 10
  return 5
}

function waitingBonus(state: string, minutesWaiting: number | null): number {
  if (minutesWaiting === null || !Number.isFinite(minutesWaiting) || minutesWaiting <= 0) {
    return 0
  }

  if (AWAITING_STATES.has(state)) return Math.min(8, Math.floor(minutesWaiting / 60))
  if (RUNNING_STATES.has(state) && minutesWaiting > 120) return 20
  return 0
}

export function computeTriageScore(input: TriageScoreInput): number {
  const prBonus = input.hasPr ? 8 : 0
  const priorityBonus = input.repoPriority ?? 0

  return clampScore(
    baseScoreForState(input.state) +
      waitingBonus(input.state, input.minutesWaiting) +
      prBonus +
      priorityBonus,
  )
}
