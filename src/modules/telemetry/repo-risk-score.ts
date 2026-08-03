export type RepoRiskInput = {
  totalSessions: number
  failedSessions: number
  staleSessions: number
  openPrs: number
}

export function computeRepoRiskScore(input: RepoRiskInput): number {
  if (input.totalSessions <= 0) return 0

  const failurePressure = input.failedSessions / input.totalSessions
  const stalePressure = input.staleSessions / input.totalSessions
  const reviewPressure = Math.min(input.openPrs / Math.max(input.totalSessions, 1), 1)

  return Math.min(100, Math.round(failurePressure * 55 + stalePressure * 30 + reviewPressure * 15))
}
