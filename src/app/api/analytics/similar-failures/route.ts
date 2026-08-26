import { NextRequest, NextResponse } from "next/server"

import { auth } from "@/auth"
import { env } from "@/env"
import { withErrorHandler } from "@/lib/api-error-handler"
import prisma from "@/lib/db"
import { logger } from "@/lib/logger"
import { searchSimilarFailures } from "@/modules/telemetry/similar-failures"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

async function GET_HANDLER(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const query = request.nextUrl.searchParams.get("q") ?? ""
  const limit = Number(request.nextUrl.searchParams.get("limit") ?? "10")

  if (!env.DATABASE_URL) {
    return NextResponse.json(
      { ok: true, configured: false, results: [] },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  }

  try {
    const results = await searchSimilarFailures(prisma, query, limit)
    return NextResponse.json(
      { ok: true, configured: true, results },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  } catch (error) {
    logger.warn({ err: error }, "Similar failure search degraded")
    return NextResponse.json(
      { ok: true, configured: false, results: [] },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  }
}

export const GET = withErrorHandler(GET_HANDLER)
