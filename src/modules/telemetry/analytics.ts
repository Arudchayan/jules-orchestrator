import { classifyFailure, type FailureCategory } from "./failure-taxonomy"

const WAITING_STATES = new Set(["AWAITING_PLAN_APPROVAL", "AWAITING_USER_FEEDBACK"])

export type AnalyticsObservation = {
  julesSessionId: string
  state: string
  observedAt?: Date | string | null
  updateTime?: Date | string | null
  createTime?: Date | string | null
  failReasonRaw?: string | null
}

export type FailureMix = {
  total: number
  categories: Partial<Record<FailureCategory, number>>
}

export type FailureSpike = {
  isSpike: boolean
  baseline: number
  latest: number
  threshold: number
}

export type QuotaForecastInput = {
  used: number
  dailyLimit: number
  daysLeft: number
}

export type QuotaForecast = {
  totalLimit: number
  remaining: number
  allowedPerDay: number
  percentUsed: number
  isOverLimit: boolean
}

function timestampForObservation(observation: AnalyticsObservation): number {
  const value = observation.observedAt ?? observation.updateTime ?? observation.createTime
  if (value instanceof Date) return value.getTime()
  if (typeof value === "string" && value.trim()) return Date.parse(value)
  return Number.NaN
}

function isWaitingState(state: string): boolean {
  return WAITING_STATES.has(state)
}

function groupedBySession(
  observations: readonly AnalyticsObservation[],
): Map<string, AnalyticsObservation[]> {
  const groups = new Map<string, AnalyticsObservation[]>()
  for (const observation of observations) {
    const group = groups.get(observation.julesSessionId) ?? []
    group.push(observation)
    groups.set(observation.julesSessionId, group)
  }

  for (const group of groups.values()) {
    group.sort((a, b) => timestampForObservation(a) - timestampForObservation(b))
  }

  return groups
}

function unblockDurationsMinutes(observations: readonly AnalyticsObservation[]): number[] {
  const durations: number[] = []
  for (const group of groupedBySession(observations).values()) {
    let blockedAt: number | null = null
    for (const observation of group) {
      const observedAt = timestampForObservation(observation)
      if (!Number.isFinite(observedAt)) continue

      if (isWaitingState(observation.state)) {
        blockedAt ??= observedAt
        continue
      }

      if (blockedAt !== null) {
        const elapsedMs = observedAt - blockedAt
        if (Number.isFinite(elapsedMs) && elapsedMs >= 0) {
          durations.push(elapsedMs / 60_000)
        }
        blockedAt = null
      }
    }
  }

  return durations
}

export function computeMttuMinutes(observations: readonly AnalyticsObservation[]): number {
  const durations = unblockDurationsMinutes(observations)
  if (durations.length === 0) return 0

  const total = durations.reduce((sum, value) => sum + value, 0)
  return Math.round(total / durations.length)
}

export function unblockRate(observations: readonly AnalyticsObservation[]): number {
  let blockedSessions = 0
  let unblockedSessions = 0

  for (const group of groupedBySession(observations).values()) {
    let sawWaiting = false
    let hasUnblocked = false
    for (const observation of group) {
      if (isWaitingState(observation.state)) {
        sawWaiting = true
      } else if (sawWaiting) {
        hasUnblocked = true
        break
      }
    }

    if (sawWaiting) blockedSessions += 1
    if (hasUnblocked) unblockedSessions += 1
  }

  return blockedSessions === 0 ? 0 : unblockedSessions / blockedSessions
}

export function failureMix(snapshots: readonly AnalyticsObservation[]): FailureMix {
  const categories: Partial<Record<FailureCategory, number>> = {}
  let total = 0

  for (const snapshot of snapshots) {
    if (snapshot.state !== "FAILED") continue

    total += 1
    const category = classifyFailure(snapshot.failReasonRaw ?? "")
    categories[category] = (categories[category] ?? 0) + 1
  }

  return { total, categories }
}

export function detectFailureSpike(
  dailyFailCounts: readonly number[],
  threshold: number,
): FailureSpike {
  const latest = Math.max(0, dailyFailCounts[dailyFailCounts.length - 1] ?? 0)
  if (dailyFailCounts.length < 2 || !Number.isFinite(threshold) || threshold <= 0) {
    return { isSpike: false, baseline: 0, latest, threshold }
  }

  const prior = dailyFailCounts.slice(0, -1).map((count) => Math.max(0, count))
  const baseline = prior.reduce((sum, count) => sum + count, 0) / prior.length
  const isSpike = baseline > 0 && latest >= baseline * threshold

  return { isSpike, baseline, latest, threshold }
}

export function forecastQuotaBurn(input: QuotaForecastInput): QuotaForecast {
  const used = Math.max(0, input.used)
  const dailyLimit = Math.max(0, input.dailyLimit)
  const daysLeft = Math.max(0, input.daysLeft)
  const totalLimit = dailyLimit * daysLeft
  const rawRemaining = totalLimit - used
  const remaining = Math.max(0, rawRemaining)
  const allowedPerDay = daysLeft > 0 ? remaining / daysLeft : 0
  const percentUsed = totalLimit > 0 ? Math.round((used / totalLimit) * 100) : 0

  return {
    totalLimit,
    remaining,
    allowedPerDay,
    percentUsed,
    isOverLimit: rawRemaining < 0,
  }
}
