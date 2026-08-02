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

export type RepoCohort = {
  repo: string
  total: number
  failed: number
  completed: number
  withPr: number
  failureRate: number
}

export type WorkflowHealth = {
  totalRuns: number
  running: number
  completed: number
  failed: number
  cancelled: number
  successRate: number
}

export type WebhookVolume = {
  totalEvents: number
  totalInvocations: number
  received: number
  failed: number
}

export type PromptFailureInsight = {
  bucket: "short" | "medium" | "long"
  total: number
  failed: number
  failureRate: number
}

type RepoObservation = AnalyticsObservation & {
  source?: string | null
  hasPr?: boolean | null
}

type PromptObservation = AnalyticsObservation & {
  prompt?: string | null
}

type WorkflowRunObservation = {
  status: string
}

type WebhookEventObservation = {
  status: string
}

function timestampForObservation(observation: AnalyticsObservation): number {
  const value = observation.observedAt ?? observation.updateTime ?? observation.createTime
  return timestampForValue(value)
}

function timestampForValue(value: Date | string | null | undefined): number {
  if (value instanceof Date) return value.getTime()
  if (typeof value === "string") return Date.parse(value)
  return Number.NaN
}

function compareLexically(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

export function compareObservationTimestamps(
  a: Date | string | null | undefined,
  b: Date | string | null | undefined,
): number {
  if (typeof a === "string" && typeof b === "string") {
    const parsedA = Date.parse(a)
    const parsedB = Date.parse(b)
    if (Number.isFinite(parsedA) && Number.isFinite(parsedB)) return parsedA - parsedB

    return compareLexically(a, b)
  }

  const timestampA = timestampForValue(a)
  const timestampB = timestampForValue(b)
  if (Number.isFinite(timestampA) && Number.isFinite(timestampB)) return timestampA - timestampB

  return compareLexically(String(a ?? ""), String(b ?? ""))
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
    group.sort((a, b) => {
      const valA = a.observedAt ?? a.updateTime ?? a.createTime
      const valB = b.observedAt ?? b.updateTime ?? b.createTime

      return compareObservationTimestamps(valA, valB)
    })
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

function repoLabel(source: string | null | undefined): string {
  if (!source?.trim()) return "Unknown repository"

  const parts = source.split("/").filter(Boolean)
  if (parts.length >= 2) return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`
  return source
}

export function repoCohorts(snapshots: readonly RepoObservation[]): RepoCohort[] {
  const cohorts = new Map<string, RepoCohort>()

  for (const snapshot of snapshots) {
    const repo = repoLabel(snapshot.source)
    const cohort =
      cohorts.get(repo) ??
      {
        repo,
        total: 0,
        failed: 0,
        completed: 0,
        withPr: 0,
        failureRate: 0,
      }

    cohort.total += 1
    if (snapshot.state === "FAILED") cohort.failed += 1
    if (snapshot.state === "COMPLETED") cohort.completed += 1
    if (snapshot.hasPr) cohort.withPr += 1
    cohort.failureRate = cohort.total === 0 ? 0 : cohort.failed / cohort.total
    cohorts.set(repo, cohort)
  }

  return [...cohorts.values()].sort((a, b) => b.total - a.total || a.repo.localeCompare(b.repo))
}

export function workflowHealth(runs: readonly WorkflowRunObservation[]): WorkflowHealth {
  const health: WorkflowHealth = {
    totalRuns: runs.length,
    running: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
    successRate: 0,
  }

  for (const run of runs) {
    switch (run.status) {
      case "running":
      case "pending":
      case "paused":
        health.running += 1
        break
      case "completed":
        health.completed += 1
        break
      case "failed":
        health.failed += 1
        break
      case "cancelled":
        health.cancelled += 1
        break
      default: {
        const _exhaustive: never = run.status as never
        void _exhaustive
        health.running += 1
      }
    }
  }

  health.successRate = health.totalRuns === 0 ? 0 : health.completed / health.totalRuns
  return health
}

export function webhookVolume(
  integrationEvents: readonly WebhookEventObservation[],
  invocations: readonly WebhookEventObservation[],
): WebhookVolume {
  const all = [...integrationEvents, ...invocations]
  let failed = 0
  let received = 0

  for (const event of all) {
    const normalized = event.status.toLowerCase()
    if (normalized === "failed" || normalized === "error") {
      failed += 1
    } else {
      received += 1
    }
  }

  return {
    totalEvents: integrationEvents.length,
    totalInvocations: invocations.length,
    received,
    failed,
  }
}

function promptBucket(prompt: string | null | undefined): PromptFailureInsight["bucket"] {
  const length = prompt?.trim().length ?? 0
  if (length < 250) return "short"
  if (length < 1000) return "medium"
  return "long"
}

export function promptFailureInsights(
  observations: readonly PromptObservation[],
): PromptFailureInsight[] {
  const buckets = new Map<PromptFailureInsight["bucket"], PromptFailureInsight>([
    ["short", { bucket: "short", total: 0, failed: 0, failureRate: 0 }],
    ["medium", { bucket: "medium", total: 0, failed: 0, failureRate: 0 }],
    ["long", { bucket: "long", total: 0, failed: 0, failureRate: 0 }],
  ])

  for (const observation of observations) {
    const bucket = buckets.get(promptBucket(observation.prompt))
    if (!bucket) continue

    bucket.total += 1
    if (observation.state === "FAILED") bucket.failed += 1
    bucket.failureRate = bucket.total === 0 ? 0 : bucket.failed / bucket.total
  }

  return [...buckets.values()]
}
