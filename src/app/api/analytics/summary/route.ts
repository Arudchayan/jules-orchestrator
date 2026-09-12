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
  promptFailureInsights,
  repoCohorts,
  unblockRate,
  webhookVolume,
  workflowHealth,
  type AnalyticsObservation,
} from "@/modules/telemetry/analytics"
import { fetchPrMergeLagFromGitHub } from "@/modules/telemetry/github-pr-merge-lag"
import { getTeamVisibility, snapshotOwnerWhere } from "@/modules/teams/visible-users"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const CSV_EXPORT_WINDOW_DAYS = 7
const DEFAULT_DAILY_QUOTA = 50
const FAILURE_SPIKE_THRESHOLD = 2

type SummarySnapshot = AnalyticsObservation & {
  hasPr?: boolean
  minutesWaiting?: number | null
  prompt?: string | null
  source?: string | null
  url?: string | null
  rawJson?: string | null
  syncedAt?: Date | null
}

type WorkflowRunSummary = {
  status: string
}

type WebhookStatusSummary = {
  status: string
}

type SyncCursorSummary = {
  lastSuccessAt: Date | null
  lastError: string | null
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
    repoCohorts: [],
    prMergeLag: { count: 0, averageHours: 0 },
    workflowHealth: workflowHealth([]),
    webhookVolume: webhookVolume([], []),
    promptFailureInsights: promptFailureInsights([]),
    syncLagSlo: {
      lagSeconds: null,
      targetSeconds: 15 * 60,
      isBreached: false,
      lastError: null,
    },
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

function syncLagSlo(cursor: SyncCursorSummary | null) {
  const targetSeconds = 15 * 60
  if (!cursor?.lastSuccessAt) {
    return {
      lagSeconds: null,
      targetSeconds,
      isBreached: Boolean(cursor?.lastError),
      lastError: cursor?.lastError ?? null,
    }
  }

  const lagSeconds = Math.max(0, Math.floor((Date.now() - cursor.lastSuccessAt.getTime()) / 1000))
  return {
    lagSeconds,
    targetSeconds,
    isBreached: lagSeconds > targetSeconds || Boolean(cursor.lastError),
    lastError: cursor.lastError,
  }
}

function extractPrUrls(snapshots: readonly SummarySnapshot[]): string[] {
  const urls = new Set<string>()
  const pattern = /https:\/\/github\.com\/[^/\s"]+\/[^/\s"]+\/pull\/\d+/g

  for (const snapshot of snapshots) {
    const haystack = [snapshot.rawJson, snapshot.url].filter(Boolean).join("\n")
    for (const match of haystack.matchAll(pattern)) {
      urls.add(match[0])
    }
  }

  return [...urls]
}

async function createSpikeNotificationIfNeeded(spike: ReturnType<typeof detectFailureSpike>) {
  if (!spike.isSpike) return

  await prisma.notification.create({
    data: {
      type: "analytics.failure_spike",
      title: "Failure spike detected",
      message: `Latest failed sessions (${spike.latest}) exceeded baseline (${spike.baseline.toFixed(1)}) by ${spike.threshold}x.`,
      data: JSON.stringify(spike),
      channels: JSON.stringify(["app"]),
      status: "pending",
    },
  })
}

async function buildMetrics({
  snapshots,
  workflowRuns,
  integrationEvents,
  webhookInvocations,
  syncCursor,
}: {
  snapshots: readonly SummarySnapshot[]
  workflowRuns: readonly WorkflowRunSummary[]
  integrationEvents: readonly WebhookStatusSummary[]
  webhookInvocations: readonly WebhookStatusSummary[]
  syncCursor: SyncCursorSummary | null
}) {
  const spike = detectFailureSpike(
    dailyFailureCounts(snapshots, CSV_EXPORT_WINDOW_DAYS),
    FAILURE_SPIKE_THRESHOLD,
  )
  try {
    await createSpikeNotificationIfNeeded(spike)
  } catch (error) {
    logger.warn({ err: error }, "Failure spike notification could not be queued")
  }

  return {
    totalSessions: snapshots.length,
    mttuMinutes: computeMttuMinutes(snapshots),
    unblockRate: unblockRate(snapshots),
    failureMix: failureMix(snapshots),
    failureSpike: spike,
    quotaForecast: forecastQuotaBurn({
      used: snapshots.length,
      dailyLimit: DEFAULT_DAILY_QUOTA,
      daysLeft: CSV_EXPORT_WINDOW_DAYS,
    }),
    repoCohorts: repoCohorts(snapshots),
    prMergeLag: await fetchPrMergeLagFromGitHub(extractPrUrls(snapshots)),
    workflowHealth: workflowHealth(workflowRuns),
    webhookVolume: webhookVolume(integrationEvents, webhookInvocations),
    promptFailureInsights: promptFailureInsights(snapshots),
    syncLagSlo: syncLagSlo(syncCursor),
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
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });
    // Team scoping (G66): prompt/rawJson-bearing snapshots are visible only
    // to owners + teammates. Workflow-run counts follow the owning workflow
    // (legacy unattributed workflows stay counted for everyone). Webhook /
    // integration-event volume is instance-level (status only) and unscoped.
    const visibility = user ? await getTeamVisibility(prisma, user.id) : null;
    const snapshotWhere = visibility ? snapshotOwnerWhere(visibility.visibleUserIds) : {};
    const runWhere = visibility
      ? {
          workflow: {
            OR: [
              { userId: { in: visibility.visibleUserIds } },
              { teamId: { in: visibility.teamIds } },
              { userId: null, teamId: null },
            ],
          },
        }
      : {};
    const [snapshots, workflowRuns, integrationEvents, webhookInvocations, syncCursor] = await Promise.all([
      prisma.julesSessionSnapshot.findMany({
        where: snapshotWhere,
        orderBy: { updateTime: "asc" },
        select: {
          julesSessionId: true,
          state: true,
          hasPr: true,
          failReasonRaw: true,
          minutesWaiting: true,
          prompt: true,
          source: true,
          url: true,
          rawJson: true,
          createTime: true,
          updateTime: true,
          syncedAt: true,
        },
      }),
      prisma.workflowRun.findMany({
        where: runWhere,
        select: { status: true },
      }),
      prisma.integrationEvent.findMany({
        select: { status: true },
      }),
      prisma.webhookInvocation.findMany({
        select: { status: true },
      }),
      prisma.ingestCursor.findUnique({
        where: { key: "jules-sessions" },
        select: { lastSuccessAt: true, lastError: true },
      }),
    ])

    return NextResponse.json(
      {
        ok: true,
        configured: true,
        generatedAt: new Date().toISOString(),
        metrics: await buildMetrics({
          snapshots,
          workflowRuns,
          integrationEvents,
          webhookInvocations,
          syncCursor,
        }),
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
