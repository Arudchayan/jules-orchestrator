import { NextResponse } from "next/server"

import { auth } from "@/auth"
import { env } from "@/env"
import prisma from "@/lib/db"
import { logger } from "@/lib/logger"
import { getTeamVisibility } from "@/modules/teams/visible-users"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const HEARTBEAT_INTERVAL_MS = 15_000
const JULES_SESSIONS_CURSOR_KEY = "jules-sessions"
const MAX_CONSECUTIVE_DB_FAILURES = 3

type SyncEventPayload = {
  lastSuccessAt: string
}

type TransitionEventPayload = {
  id: string
  julesSessionId: string
  fromState: string | null
  toState: string
  observedAt: string
}

function sseComment(comment: string): string {
  return `: ${comment}\n\n`
}

function sseEvent(event: string, data: unknown, id?: string): string {
  const lines = [`event: ${event}`, `data: ${JSON.stringify(data)}`]
  if (id) lines.unshift(`id: ${id}`)
  return `${lines.join("\n")}\n\n`
}

async function latestSyncSuccessIso(): Promise<string | null> {
  if (!env.DATABASE_URL) return null

  const cursor = await prisma.ingestCursor.findUnique({
    where: { key: JULES_SESSIONS_CURSOR_KEY },
    select: { lastSuccessAt: true },
  })

  return cursor?.lastSuccessAt?.toISOString() ?? null
}

async function transitionsAfter(
  observedAfter: Date | null,
  visibleUserIds: string[] | null,
): Promise<TransitionEventPayload[]> {
  if (!env.DATABASE_URL) return []

  const rows = await prisma.sessionStateTransition.findMany({
    where: observedAfter ? { observedAt: { gt: observedAfter } } : {},
    orderBy: { observedAt: "asc" },
    take: 25,
    select: {
      id: true,
      julesSessionId: true,
      fromState: true,
      toState: true,
      observedAt: true,
    },
  })

  // Team scoping (G66): transitions carry only a session id, so resolve the
  // owners for this small batch and drop anything outside my teams.
  // visibleUserIds == null skips filtering (unit-test seam, never in prod).
  let allowed = new Set(rows.map((row) => row.julesSessionId))
  if (visibleUserIds) {
    const owners = await prisma.julesSessionSnapshot.findMany({
      where: { julesSessionId: { in: [...allowed] } },
      select: { julesSessionId: true, userId: true },
    })
    const visible = new Set(visibleUserIds)
    allowed = new Set(
      owners
        .filter((row) => !row.userId || visible.has(row.userId))
        .map((row) => row.julesSessionId),
    )
  }

  return rows
    .filter((row) => allowed.has(row.julesSessionId)).map((row) => ({
    id: row.id,
    julesSessionId: row.julesSessionId,
    fromState: row.fromState,
    toState: row.toState,
    observedAt: row.observedAt.toISOString(),
  }))
}

export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const encoder = new TextEncoder()
  const lastEventId = request.headers.get("last-event-id")
  let cleanupStream: (() => void) | null = null

  // Team scoping (G66), resolved once per connection. Unknown DB users keep
  // the legacy unfiltered view rather than an empty stream.
  const streamUser = env.DATABASE_URL
    ? await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true },
      })
    : null
  const visibleUserIds = streamUser ? (await getTeamVisibility(prisma, streamUser.id)).visibleUserIds : null

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let isClosed = false
      // Last-Event-ID resume applies to the transition cursor only (all event
      // ids are observedAt timestamps). The sync tick keeps its own dedupe
      // cursor starting at null so a (re)connect always emits the current
      // baseline once, then skips unchanged ticks.
      let lastEmittedSyncAt: string | null = null
      let lastTransitionObservedAt: Date | null = null
      if (lastEventId) {
        const resumedAt = new Date(lastEventId)
        if (Number.isFinite(resumedAt.getTime())) {
          lastTransitionObservedAt = resumedAt
        }
      }
      let heartbeatInterval: ReturnType<typeof setInterval> | null = null
      let syncInterval: ReturnType<typeof setInterval> | null = null
      let dbFailures = 0
      let dbPaused = false

      const enqueue = (message: string) => {
        if (isClosed) return

        try {
          controller.enqueue(encoder.encode(message))
        } catch {
          cleanup()
        }
      }

      const emitHeartbeat = () => {
        enqueue(sseComment(`heartbeat ${new Date().toISOString()}`))
      }

      const pollSyncCursor = async () => {
        if (!env.DATABASE_URL) return

        try {
          const lastSuccessAt = await latestSyncSuccessIso()
          if (!lastSuccessAt || lastSuccessAt === lastEmittedSyncAt) return

          lastEmittedSyncAt = lastSuccessAt
          enqueue(
            sseEvent(
              "sync",
              { lastSuccessAt } satisfies SyncEventPayload,
              lastSuccessAt,
            ),
          )
        } catch (error) {
          logger.warn({ err: error }, "Inbox stream sync cursor poll failed")
          return false
        }
        return true
      }

      const pollTransitions = async () => {
        if (!env.DATABASE_URL) return

        try {
          const transitions = await transitionsAfter(lastTransitionObservedAt, visibleUserIds)
          for (const transition of transitions) {
            lastTransitionObservedAt = new Date(transition.observedAt)
            enqueue(sseEvent("transition", transition, transition.observedAt))
          }
        } catch (error) {
          logger.warn({ err: error }, "Inbox stream transition poll failed")
          return false
        }
        return true
      }

      const pollLatestEvents = async () => {
        if (dbPaused) return

        const [transitionsOk, syncOk] = await Promise.all([pollTransitions(), pollSyncCursor()])
        if (!transitionsOk || !syncOk) {
          dbFailures += 1
        } else {
          dbFailures = 0
        }

        if (dbFailures >= MAX_CONSECUTIVE_DB_FAILURES) {
          dbPaused = true
          if (syncInterval) clearInterval(syncInterval)
          enqueue(sseComment("database unavailable; sync polling paused"))
        }
      }

      function cleanup() {
        if (isClosed) return

        isClosed = true
        if (heartbeatInterval) clearInterval(heartbeatInterval)
        if (syncInterval) clearInterval(syncInterval)
        request.signal.removeEventListener("abort", cleanup)
        try {
          controller.close()
        } catch {
          return
        }
      }

      cleanupStream = cleanup
      request.signal.addEventListener("abort", cleanup, { once: true })
      enqueue("retry: 15000\n\n")
      enqueue(sseComment(lastEventId ? `last-event-id ${lastEventId}` : "connected"))
      emitHeartbeat()
      void pollLatestEvents()

      heartbeatInterval = setInterval(emitHeartbeat, HEARTBEAT_INTERVAL_MS)
      syncInterval = setInterval(() => {
        void pollLatestEvents()
      }, HEARTBEAT_INTERVAL_MS)
    },
    cancel() {
      cleanupStream?.()
    },
  })

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  })
}
