export type StuckInput = {
  state: string
  minutesSinceActivity: number
  thresholdHours?: number
}

const STUCK_CANDIDATE_STATES = new Set(["QUEUED", "PLANNING", "IN_PROGRESS", "PAUSED"])

export function isStuck({
  state,
  minutesSinceActivity,
  thresholdHours = 4,
}: StuckInput): boolean {
  if (!STUCK_CANDIDATE_STATES.has(state)) return false
  if (!Number.isFinite(minutesSinceActivity) || minutesSinceActivity < 0) return false
  if (!Number.isFinite(thresholdHours) || thresholdHours <= 0) return false

  return minutesSinceActivity > thresholdHours * 60
}
