const WAITING_STATES = new Set(["AWAITING_PLAN_APPROVAL", "AWAITING_USER_FEEDBACK"])
const DEFAULT_STATE = "STATE_UNSPECIFIED"

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function nullableString(value) {
  return typeof value === "string" && value.trim() ? value : null
}

function optionalString(value, fallback) {
  return nullableString(value) ?? fallback
}

function optionalDate(value, fallback) {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value
  if (typeof value !== "string" || !value.trim()) return fallback

  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time) : fallback
}

function lastPathPart(value) {
  const parts = value.split("/").filter(Boolean)
  return parts[parts.length - 1] ?? value
}

export function sessionIdFor(session) {
  const explicitId = nullableString(session.id)
  if (explicitId) return explicitId

  const name = nullableString(session.name)
  if (name) return lastPathPart(name)

  throw new Error("Jules session snapshot requires either id or name")
}

function sourceFor(session) {
  if (isObject(session.sourceContext)) {
    return nullableString(session.sourceContext.source)
  }
  return null
}

function hasPullRequest(session, fallback) {
  if (!Array.isArray(session.outputs)) return fallback
  return session.outputs.some((output) => Boolean(output.pullRequest?.url))
}

function nestedString(value, path) {
  let current = value
  for (const key of path) {
    if (!isObject(current)) return null
    current = current[key]
  }
  return nullableString(current)
}

function rawJsonFor(session) {
  try {
    return JSON.stringify(session)
  } catch {
    return null
  }
}

export function extractFailReason(session) {
  if (!isObject(session)) return null

  return (
    nullableString(session.failReasonRaw) ??
    nullableString(session.failureReason) ??
    nullableString(session.errorMessage) ??
    nestedString(session.error, ["message"]) ??
    nestedString(session.sessionFailed, ["reason"])
  )
}

export function computeMinutesWaiting(snapshot, now = new Date()) {
  if (!WAITING_STATES.has(snapshot.state)) return null

  const start = snapshot.updateTime ?? snapshot.createTime
  if (!start) return null

  const elapsedMs = now.getTime() - start.getTime()
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 0

  return Math.floor(elapsedMs / 60_000)
}

export function detectTransition(previous, next, observedAt = new Date()) {
  if (!previous || previous.state === next.state) return null

  return {
    julesSessionId: next.julesSessionId,
    fromState: previous.state,
    toState: next.state,
    observedAt,
  }
}

export function mergeSnapshot(previous, session, options = {}) {
  const now = options.now ?? new Date()
  const createTime = optionalDate(session.createTime, previous?.createTime ?? null)
  const updateTime = optionalDate(session.updateTime, previous?.updateTime ?? null)
  const snapshot = {
    julesSessionId: sessionIdFor(session),
    title: optionalString(session.title, previous?.title ?? null),
    state: nullableString(session.state) ?? DEFAULT_STATE,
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
    createTime,
    updateTime,
    rawJson: rawJsonFor(session) ?? previous?.rawJson ?? null,
    syncedAt: now,
    userId: options.userId ?? previous?.userId ?? null,
  }

  snapshot.minutesWaiting = computeMinutesWaiting(snapshot, now)
  return snapshot
}
