import { NextResponse } from "next/server"

import { auth } from "@/auth"
import { env } from "@/env"
import { withErrorHandler } from "@/lib/api-error-handler"
import prisma from "@/lib/db"
import { logger } from "@/lib/logger"

export const runtime = "nodejs"

const JULES_SESSIONS_CURSOR_KEY = "jules-sessions"

function lagSeconds(lastSuccessAt: Date | null | undefined): number | null {
  if (!lastSuccessAt) return null

  const elapsedMs = Date.now() - lastSuccessAt.getTime()
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 0

  return Math.floor(elapsedMs / 1000)
}

async function GET_HANDLER() {
  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (!env.DATABASE_URL) {
    return NextResponse.json(
      {
        configured: false,
        cursor: null,
        lagSeconds: null,
        message: "Database is not configured; Jules snapshot sync has not run.",
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  }

  try {
    const cursor = await prisma.ingestCursor.findUnique({
      where: { key: JULES_SESSIONS_CURSOR_KEY },
      select: {
        key: true,
        cursor: true,
        lastSuccessAt: true,
        lastError: true,
        updatedAt: true,
      },
    })

    return NextResponse.json(
      {
        configured: true,
        cursor,
        lagSeconds: lagSeconds(cursor?.lastSuccessAt),
        message: cursor
          ? "Jules snapshot sync cursor found."
          : "Jules snapshot sync has not run yet.",
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch telemetry sync status")
    return NextResponse.json(
      {
        configured: true,
        cursor: null,
        lagSeconds: null,
        message: "Unable to read Jules snapshot sync status.",
      },
      { status: 200, headers: { "Cache-Control": "private, no-store" } },
    )
  }
}

export const GET = withErrorHandler(GET_HANDLER)
