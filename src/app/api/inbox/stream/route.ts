import { NextResponse } from "next/server"

import { auth } from "@/auth"
import { env } from "@/env"
import prisma from "@/lib/db"
import { logger } from "@/lib/logger"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const HEARTBEAT_INTERVAL_MS = 15_000
const JULES_SESSIONS_CURSOR_KEY = "jules-sessions"

type SyncEventPayload = {
  lastSuccessAt: string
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

export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const encoder = new TextEncoder()
  const lastEventId = request.headers.get("last-event-id")
  let cleanupStream: (() => void) | null = null

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let isClosed = false
      let lastEmittedId = lastEventId
      let heartbeatInterval: ReturnType<typeof setInterval> | null = null
      let syncInterval: ReturnType<typeof setInterval> | null = null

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
          if (!lastSuccessAt || lastSuccessAt === lastEmittedId) return

          lastEmittedId = lastSuccessAt
          enqueue(
            sseEvent(
              "sync",
              { lastSuccessAt } satisfies SyncEventPayload,
              lastSuccessAt,
            ),
          )
        } catch (error) {
          logger.warn({ err: error }, "Inbox stream sync cursor poll failed")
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
      void pollSyncCursor()

      heartbeatInterval = setInterval(emitHeartbeat, HEARTBEAT_INTERVAL_MS)
      syncInterval = setInterval(() => {
        void pollSyncCursor()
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
