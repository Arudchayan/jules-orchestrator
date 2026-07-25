import { NextResponse } from "next/server"

import { auth } from "@/auth"
import { env } from "@/env"
import { withErrorHandler } from "@/lib/api-error-handler"
import prisma from "@/lib/db"
import { logger } from "@/lib/logger"
import {
  computeMttuMinutes,
  detectFailureSpike,
  failureMix,
  forecastQuotaBurn,
  unblockRate,
  type AnalyticsObservation,
} from "@/modules/telemetry/analytics"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const CSV_EXPORT_WINDOW_DAYS = 7
const DEFAULT_DAILY_QUOTA = 50
const FAILURE_SPIKE_THRESHOLD = 2

type SummarySnapshot = AnalyticsObservation & {
  hasPr?: boolean
  minutesWaiting?: number | null
}

function emptyMetrics() {
  return {
    totalSessions: 0,
    mttuMinutes: 0,
    unblockRate: 0,
    failureMix: { total: 0, categories: {} },
    failureSpike: detectFailureSpike([], FAILURE_SPIKE_THRESHOLD),
    quotaForecast: forecastQuotaBurn({
      used: 0,
      dailyLimit: DEFAULT_DAILY_QUOTA,
      daysLeft: CSV_EXPORT_WINDOW_DAYS,
    }),
  }
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function dailyFailureCounts(snapshots: readonly SummarySnapshot[], days: number): number[] {
  const now = new Date()
  const counts = new Map<string, number>()
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(now)
    date.setUTCDate(date.getUTCDate() - offset)
    counts.set(dayKey(date), 0)
  }

  for (const snapshot of snapshots) {
    if (snapshot.state !== "FAILED") continue
    const value = snapshot.updateTime ?? snapshot.createTime ?? snapshot.observedAt
    const date = value instanceof Date ? value : typeof value === "string" ? new Date(value) : null
    if (!date || !Number.isFinite(date.getTime())) continue

    const key = dayKey(date)
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  return [...counts.values()]
}

function buildMetrics(snapshots: readonly SummarySnapshot[]) {
  return {
    totalSessions: snapshots.length,
    mttuMinutes: computeMttuMinutes(snapshots),
    unblockRate: unblockRate(snapshots),
    failureMix: failureMix(snapshots),
    failureSpike: detectFailureSpike(
      dailyFailureCounts(snapshots, CSV_EXPORT_WINDOW_DAYS),
      FAILURE_SPIKE_THRESHOLD,
    ),
    quotaForecast: forecastQuotaBurn({
      used: snapshots.length,
      dailyLimit: DEFAULT_DAILY_QUOTA,
      daysLeft: CSV_EXPORT_WINDOW_DAYS,
    }),
  }
}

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
        generatedAt: new Date().toISOString(),
        metrics: emptyMetrics(),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  }

  try {
    const snapshots = await prisma.julesSessionSnapshot.findMany({
      orderBy: { updateTime: "asc" },
      select: {
        julesSessionId: true,
        state: true,
        hasPr: true,
        failReasonRaw: true,
        minutesWaiting: true,
        createTime: true,
        updateTime: true,
      },
    })

    return NextResponse.json(
      {
        ok: true,
        configured: true,
        generatedAt: new Date().toISOString(),
        metrics: buildMetrics(snapshots),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  } catch (error) {
    logger.warn({ err: error }, "Analytics summary degraded because snapshots could not be read")
    return NextResponse.json(
      {
        ok: true,
        configured: false,
        generatedAt: new Date().toISOString(),
        metrics: emptyMetrics(),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  }
}

export const GET = withErrorHandler(GET_HANDLER)
