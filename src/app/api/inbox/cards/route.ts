import { NextRequest, NextResponse } from "next/server"

import { auth } from "@/auth"
import { env } from "@/env"
import { withErrorHandler } from "@/lib/api-error-handler"
import prisma from "@/lib/db"
import { logger } from "@/lib/logger"
import { getLatestClaimsForSessions } from "@/modules/inbox/claim"
import { getTeamVisibility, snapshotOwnerWhere } from "@/modules/teams/visible-users"
import { projectInboxCard } from "@/modules/telemetry/project-inbox-card"
import type { JulesSessionSnapshotRecord } from "@/modules/telemetry/types"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const INBOX_CARDS_DEFAULT_LIMIT = 50
export const INBOX_CARDS_MAX_LIMIT = 50

function parsePagination(url: string | undefined) {
  if (!url) return { cursor: null as string | null, limit: INBOX_CARDS_DEFAULT_LIMIT }
  try {
    const params = new URL(url).searchParams
    const rawCursor = params.get("cursor")?.trim()
    const rawLimit = params.get("limit")
    let limit = INBOX_CARDS_DEFAULT_LIMIT
    if (rawLimit !== null) {
      const parsed = Number.parseInt(rawLimit, 10)
      if (Number.isFinite(parsed)) limit = Math.min(Math.max(parsed, 1), INBOX_CARDS_MAX_LIMIT)
    }
    return { cursor: rawCursor ? rawCursor : null, limit }
  } catch {
    return { cursor: null as string | null, limit: INBOX_CARDS_DEFAULT_LIMIT }
  }
}

async function GET_HANDLER(request?: NextRequest) {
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

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  })
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { cursor, limit } = parsePagination(request?.url)

  // Team scoping (G66): my cards + teammates' cards + unattributed rows.
  // Anything owned by a user outside my teams stays invisible.
  const visibility = await getTeamVisibility(prisma, user.id)

  try {
    const snapshots = (await prisma.julesSessionSnapshot.findMany({
      where: snapshotOwnerWhere(visibility.visibleUserIds),
      orderBy: [{ updateTime: "desc" }, { createTime: "desc" }],
      ...(cursor ? { cursor: { julesSessionId: cursor }, skip: 1 } : {}),
      take: limit,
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

    const sessionIds = snapshots.map((snapshot) => snapshot.julesSessionId)
    const claims = await getLatestClaimsForSessions({
      prisma,
      sessionIds,
    })

    const cards = snapshots.map((snapshot) => {
      const claim = claims.get(snapshot.julesSessionId)
      return {
        ...projectInboxCard(snapshot),
        claimedBy: claim?.claimedBy ?? null,
        claimedAt: claim?.claimedAt ?? null,
      }
    })
    const nextCursor = snapshots.length === limit ? snapshots[snapshots.length - 1].julesSessionId : null

    return NextResponse.json(
      {
        ok: true,
        configured: true,
        snapshotAvailable: snapshots.length > 0,
        cards,
        nextCursor,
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
