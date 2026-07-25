import type {
  JulesSessionSnapshotRecord,
  JulesSessionSnapshotSource,
  MergeSnapshotOptions,
  SessionStateTransitionInput,
} from "./types"

const WAITING_STATES = new Set(["AWAITING_PLAN_APPROVAL", "AWAITING_USER_FEEDBACK"])

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null
}

function optionalString(value: unknown, fallback: string | null): string | null {
  const next = nullableString(value)
  return next ?? fallback
}

function optionalDate(value: unknown, fallback: Date | null): Date | null {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return value
  }

  if (typeof value !== "string" || !value.trim()) {
    return fallback
  }

  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time) : fallback
}

function lastPathPart(value: string): string {
  const parts = value.split("/").filter(Boolean)
  return parts[parts.length - 1] ?? value
}

function sessionIdFor(session: JulesSessionSnapshotSource): string {
  const explicitId = nullableString(session.id)
  if (explicitId) return explicitId

  const name = nullableString(session.name)
  if (name) return lastPathPart(name)

  throw new Error("Jules session snapshot requires either id or name")
}

function sourceFor(session: JulesSessionSnapshotSource): string | null {
  if (isObject(session.sourceContext)) {
    return nullableString(session.sourceContext.source)
  }

  return null
}

function hasPullRequest(session: JulesSessionSnapshotSource, fallback: boolean): boolean {
  if (!Array.isArray(session.outputs)) return fallback

  return session.outputs.some((output) => Boolean(output.pullRequest?.url))
}

function nestedString(value: unknown, path: readonly string[]): string | null {
  let current = value
  for (const key of path) {
    if (!isObject(current)) return null
    current = current[key]
  }

  return nullableString(current)
}

function rawJsonFor(session: JulesSessionSnapshotSource): string | null {
  try {
    return JSON.stringify(session)
  } catch {
    return null
  }
}

export function extractFailReason(session: unknown): string | null {
  if (!isObject(session)) return null

  return (
    nullableString(session.failReasonRaw) ??
    nullableString(session.failureReason) ??
    nullableString(session.errorMessage) ??
    nestedString(session.error, ["message"]) ??
    nestedString(session.sessionFailed, ["reason"])
  )
}

export function computeMinutesWaiting(
  snapshot: Pick<JulesSessionSnapshotRecord, "state" | "createTime" | "updateTime">,
  now = new Date(),
): number | null {
  if (!WAITING_STATES.has(snapshot.state)) return null

  const start = snapshot.updateTime ?? snapshot.createTime
  if (!start) return null

  const elapsedMs = now.getTime() - start.getTime()
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 0

  return Math.floor(elapsedMs / 60_000)
}

export function detectTransition(
  previous: Pick<JulesSessionSnapshotRecord, "julesSessionId" | "state"> | null,
  next: Pick<JulesSessionSnapshotRecord, "julesSessionId" | "state">,
  observedAt = new Date(),
): SessionStateTransitionInput | null {
  if (!previous || previous.state === next.state) return null

  return {
    julesSessionId: next.julesSessionId,
    fromState: previous.state,
    toState: next.state,
    observedAt,
  }
}

export function mergeSnapshot(
  previous: JulesSessionSnapshotRecord | null,
  session: JulesSessionSnapshotSource,
  options: MergeSnapshotOptions = {},
): JulesSessionSnapshotRecord {
  const now = options.now ?? new Date()
  const snapshotWithoutWait: JulesSessionSnapshotRecord = {
    julesSessionId: sessionIdFor(session),
    title: optionalString(session.title, previous?.title ?? null),
    state: session.state,
    prompt: optionalString(session.prompt, previous?.prompt ?? null),
    source: sourceFor(session) ?? previous?.source ?? null,
    url: optionalString(session.url, previous?.url ?? null),
    hasPr: hasPullRequest(session, previous?.hasPr ?? false),
    failReasonRaw: extractFailReason(session) ?? previous?.failReasonRaw ?? null,
    lastAgentQuestion:
      nullableString(session.lastAgentQuestion) ??
      nullableString(session.agentQuestion) ??
      nullableString(session.question) ??
      previous?.lastAgentQuestion ??
      null,
    minutesWaiting: null,
    createTime: optionalDate(session.createTime, previous?.createTime ?? null),
    updateTime: optionalDate(session.updateTime, previous?.updateTime ?? null),
    rawJson: rawJsonFor(session) ?? previous?.rawJson ?? null,
    syncedAt: now,
    userId: options.userId ?? previous?.userId ?? null,
  }

  return {
    ...snapshotWithoutWait,
    minutesWaiting: computeMinutesWaiting(snapshotWithoutWait, now),
  }
}
