#!/usr/bin/env node

import {
  computeNextCursor,
  filterSessionsUpdatedAfter,
} from "../src/modules/telemetry/delta-sync.mjs"

const JULES_API_BASE = "https://jules.googleapis.com/v1alpha"
const CURSOR_KEY = "jules-sessions"
const WAITING_STATES = new Set(["AWAITING_PLAN_APPROVAL", "AWAITING_USER_FEEDBACK"])
const MAX_429_RETRIES = 5
const DEFAULT_429_BACKOFF_MS = 1_000

function usage() {
  return [
    "Usage: JULES_API_KEY=... DATABASE_URL=... npm run sync:jules",
    "",
    "Syncs Jules session snapshots into Prisma tables:",
    `- JulesSessionSnapshot`,
    `- SessionStateTransition`,
    `- IngestCursor key "${CURSOR_KEY}"`,
    "",
    "Optional flags:",
    "  --page-size <n>  Jules list page size (default: 50)",
    "  --help           Show this message",
  ].join("\n")
}

function parsePageSize(argv) {
  const index = argv.indexOf("--page-size")
  if (index === -1) return 50

  const value = Number(argv[index + 1])
  if (Number.isInteger(value) && value > 0) return value

  throw new Error("--page-size must be a positive integer")
}

function nullableString(value) {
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

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function nestedString(value, path) {
  let current = value
  for (const key of path) {
    if (!isObject(current)) return null
    current = current[key]
  }
  return nullableString(current)
}

function lastPathPart(value) {
  const parts = value.split("/").filter(Boolean)
  return parts[parts.length - 1] ?? value
}

function sessionIdFor(session) {
  const explicitId = nullableString(session.id)
  if (explicitId) return explicitId

  const name = nullableString(session.name)
  if (name) return lastPathPart(name)

  throw new Error("Jules session snapshot requires either id or name")
}

function extractFailReason(session) {
  if (!isObject(session)) return null

  return (
    nullableString(session.failReasonRaw) ??
    nullableString(session.failureReason) ??
    nullableString(session.errorMessage) ??
    nestedString(session.error, ["message"]) ??
    nestedString(session.sessionFailed, ["reason"])
  )
}

function computeMinutesWaiting(snapshot, now) {
  if (!WAITING_STATES.has(snapshot.state)) return null

  const start = snapshot.updateTime ?? snapshot.createTime
  if (!start) return null

  const elapsedMs = now.getTime() - start.getTime()
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 0

  return Math.floor(elapsedMs / 60_000)
}

function hasPullRequest(session, fallback) {
  if (!Array.isArray(session.outputs)) return fallback
  return session.outputs.some((output) => Boolean(output.pullRequest?.url))
}

function sourceFor(session) {
  if (isObject(session.sourceContext)) {
    return nullableString(session.sourceContext.source)
  }
  return null
}

function rawJsonFor(session) {
  try {
    return JSON.stringify(session)
  } catch {
    return null
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function retryAfterMs(response, attempt) {
  const retryAfter = response.headers.get("retry-after")
  if (retryAfter) {
    const seconds = Number(retryAfter)
    if (Number.isFinite(seconds) && seconds >= 0) {
      return seconds * 1000
    }

    const dateMs = Date.parse(retryAfter)
    if (Number.isFinite(dateMs)) {
      return Math.max(0, dateMs - Date.now())
    }
  }

  return DEFAULT_429_BACKOFF_MS * 2 ** attempt
}

function mergeSnapshot(previous, session, now) {
  const snapshot = {
    julesSessionId: sessionIdFor(session),
    title: optionalString(session.title, previous?.title ?? null),
    state: nullableString(session.state) ?? "STATE_UNSPECIFIED",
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
    userId: previous?.userId ?? null,
  }

  snapshot.minutesWaiting = computeMinutesWaiting(snapshot, now)
  return snapshot
}

async function fetchSessions({ apiKey, pageSize, pageToken }) {
  const params = new URLSearchParams({ pageSize: String(pageSize) })
  if (pageToken) params.set("pageToken", pageToken)

  for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt += 1) {
    const response = await fetch(`${JULES_API_BASE}/sessions?${params}`, {
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
    })

    if (response.status === 429 && attempt < MAX_429_RETRIES) {
      const waitMs = retryAfterMs(response, attempt)
      console.warn(`Jules API 429; retrying page in ${waitMs}ms (attempt ${attempt + 1}/${MAX_429_RETRIES}).`)
      await sleep(waitMs)
      continue
    }

    if (!response.ok) {
      throw new Error(`Jules API ${response.status}: ${await response.text()}`)
    }

    return response.json()
  }

  throw new Error("Jules API 429: exhausted retry budget")
}

async function updateCursor(prisma, data) {
  await prisma.ingestCursor.upsert({
    where: { key: CURSOR_KEY },
    update: data,
    create: {
      key: CURSOR_KEY,
      ...data,
    },
  })
}

async function syncSnapshots({ prisma, apiKey, pageSize }) {
  const startedAt = new Date()
  const existingCursor = await prisma.ingestCursor.findUnique({
    where: { key: CURSOR_KEY },
  })

  const previousUpdateCursor = nullableString(existingCursor?.cursor)
  let nextUpdateCursor = previousUpdateCursor
  let pageToken
  let synced = 0
  let transitions = 0

  do {
    const page = await fetchSessions({ apiKey, pageSize, pageToken })
    const sessions = Array.isArray(page.sessions) ? page.sessions : []
    const changedSessions = filterSessionsUpdatedAfter(sessions, previousUpdateCursor)
    nextUpdateCursor = computeNextCursor(changedSessions, nextUpdateCursor)

    for (const session of changedSessions) {
      const julesSessionId = sessionIdFor(session)
      const previous = await prisma.julesSessionSnapshot.findUnique({
        where: { julesSessionId },
      })
      const merged = mergeSnapshot(previous, session, startedAt)

      if (previous && previous.state !== merged.state) {
        await prisma.sessionStateTransition.create({
          data: {
            julesSessionId,
            fromState: previous.state,
            toState: merged.state,
            observedAt: startedAt,
          },
        })
        transitions += 1
      }

      await prisma.julesSessionSnapshot.upsert({
        where: { julesSessionId },
        update: merged,
        create: merged,
      })
      synced += 1
    }

    pageToken = nullableString(page.nextPageToken) ?? undefined
  } while (pageToken)

  await updateCursor(prisma, {
    cursor: nextUpdateCursor,
    lastSuccessAt: startedAt,
    lastError: null,
  })

  return { synced, transitions, syncedAt: startedAt.toISOString() }
}

async function main() {
  if (process.argv.includes("--help")) {
    console.log(usage())
    return
  }

  const missing = []
  if (!process.env.DATABASE_URL) missing.push("DATABASE_URL")
  if (!process.env.JULES_API_KEY) missing.push("JULES_API_KEY")

  if (missing.length > 0) {
    console.log(`Skipping Jules snapshot sync; missing ${missing.join(", ")}.`)
    console.log("")
    console.log(usage())
    return
  }

  const pageSize = parsePageSize(process.argv.slice(2))
  const { PrismaClient } = await import("@prisma/client")
  const prisma = new PrismaClient()

  try {
    const result = await syncSnapshots({
      prisma,
      apiKey: process.env.JULES_API_KEY,
      pageSize,
    })
    console.log(
      `Synced ${result.synced} Jules session snapshots and ${result.transitions} transitions at ${result.syncedAt}.`,
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    try {
      await updateCursor(prisma, {
        cursor: null,
        lastError: message,
      })
    } catch {
      // If the telemetry tables do not exist yet, surface the original error below.
    }
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
