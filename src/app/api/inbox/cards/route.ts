import { NextResponse } from "next/server"

import { auth } from "@/auth"
import { env } from "@/env"
import { withErrorHandler } from "@/lib/api-error-handler"
import prisma from "@/lib/db"
import { logger } from "@/lib/logger"
import { projectInboxCard } from "@/modules/telemetry/project-inbox-card"
import type { JulesSessionSnapshotRecord } from "@/modules/telemetry/types"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const SNAPSHOT_CARD_LIMIT = 500

async function GET_HANDLER() {
  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (!env.DATABASE_URL) {
    return NextResponse.json(
      {
        ok: true,
        configured: false,
        snapshotAvailable: false,
        cards: [],
        message: "Database is not configured; falling back to live Jules sessions.",
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  }

  try {
    const snapshots = (await prisma.julesSessionSnapshot.findMany({
      orderBy: [{ updateTime: "desc" }, { createTime: "desc" }],
      take: SNAPSHOT_CARD_LIMIT,
      select: {
        julesSessionId: true,
        title: true,
        state: true,
        prompt: true,
        source: true,
        url: true,
        hasPr: true,
        failReasonRaw: true,
        lastAgentQuestion: true,
        minutesWaiting: true,
        createTime: true,
        updateTime: true,
        rawJson: true,
        syncedAt: true,
        userId: true,
      },
    })) as JulesSessionSnapshotRecord[]

    return NextResponse.json(
      {
        ok: true,
        configured: true,
        snapshotAvailable: snapshots.length > 0,
        cards: snapshots.map(projectInboxCard),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  } catch (error) {
    logger.warn({ err: error }, "Inbox snapshot cards unavailable; falling back to live Jules sessions")
    return NextResponse.json(
      {
        ok: true,
        configured: false,
        snapshotAvailable: false,
        cards: [],
        message: "Unable to read Jules session snapshots; falling back to live Jules sessions.",
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  }
}

export const GET = withErrorHandler(GET_HANDLER)
