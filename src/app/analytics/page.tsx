"use client"

import {
  AlertTriangle,
  BarChart3,
  Download,
  Gauge,
  GitPullRequest,
  Search,
  TimerReset,
  Webhook,
  Workflow,
} from "lucide-react"
import Link from "next/link"
import type React from "react"
import { useEffect, useMemo, useState } from "react"

import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  adjustRankingWeights,
  DEFAULT_RANKING_V2_WEIGHTS,
} from "@/modules/telemetry/ranking-v2"

type AnalyticsSummary = {
  ok: boolean
  configured: boolean
  generatedAt: string
  metrics: {
    totalSessions: number
    mttuMinutes: number
    unblockRate: number
    failureMix: {
      total: number
      categories: Record<string, number>
    }
    failureSpike: {
      isSpike: boolean
      baseline: number
      latest: number
      threshold: number
    }
    quotaForecast: {
      totalLimit: number
      remaining: number
      allowedPerDay: number
      percentUsed: number
      isOverLimit: boolean
    }
    repoCohorts: Array<{
      repo: string
      total: number
      failed: number
      completed: number
      withPr: number
      failureRate: number
    }>
    prMergeLag: {
      count: number
      averageHours: number
    }
    workflowHealth: {
      totalRuns: number
      running: number
      completed: number
      failed: number
      cancelled: number
      successRate: number
    }
    webhookVolume: {
      totalEvents: number
      totalInvocations: number
      received: number
      failed: number
    }
    promptFailureInsights: Array<{
      bucket: "short" | "medium" | "long"
      total: number
      failed: number
      failureRate: number
    }>
    syncLagSlo: {
      lagSeconds: number | null
      targetSeconds: number
      isBreached: boolean
      lastError: string | null
    }
  }
}

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
  accent = "primary",
}: {
  title: string
  value: string | number
  description: string
  icon: React.ElementType
  accent?: "primary" | "success" | "warning" | "destructive" | "info"
}) {
  const accentClasses: Record<NonNullable<typeof accent>, string> = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
    destructive: "bg-destructive/10 text-destructive",
    info: "bg-info/10 text-info",
  }

  return (
    <Card className="card-hover-lift border-border/70 bg-card-gradient shadow-token-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-5 pb-3">
        <CardTitle className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {title}
        </CardTitle>
        <span className={`rounded-2xl p-2 shadow-token-sm ${accentClasses[accent]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </CardHeader>
      <CardContent className="space-y-2 p-5 pt-0">
        <div className="text-3xl font-semibold tracking-tight">{value}</div>
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}

function LoadingGrid() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" aria-label="Loading analytics">
      {Array.from({ length: 4 }).map((_, index) => (
        <Card key={index} className="border-border/70 bg-card/85 shadow-token-sm">
          <CardHeader className="p-5 pb-3">
            <Skeleton className="h-4 w-28 rounded-full" />
          </CardHeader>
          <CardContent className="space-y-3 p-5 pt-0">
            <Skeleton className="h-9 w-20 rounded-lg" />
            <Skeleton className="h-4 w-full rounded-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadSummary() {
      try {
        const response = await fetch("/api/analytics/summary", { cache: "no-store" })
        if (!response.ok) {
          throw new Error(`Analytics summary failed with ${response.status}`)
        }
        const data = (await response.json()) as AnalyticsSummary
        if (!cancelled) setSummary(data)
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Analytics summary failed")
        }
      }
    }

    void loadSummary()

    return () => {
      cancelled = true
    }
  }, [])

  const failureCategories = useMemo(() => {
    if (!summary) return []
    return Object.entries(summary.metrics.failureMix.categories).sort((a, b) => b[1] - a[1])
  }, [summary])

  const metrics = summary?.metrics
  const topRepo = metrics?.repoCohorts?.[0]
  const rankingWeights = adjustRankingWeights({
    claims: metrics?.totalSessions ?? 0,
    skips: metrics?.failureMix.total ?? 0,
    openInJules: metrics?.failureSpike.latest ?? 0,
  })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Analytics"
        eyebrow="Data products"
        description="Operational metrics from Jules session snapshots: unblock speed, failure mix, anomaly signals, and quota burn."
      >
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/api/analytics/export">
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Link>
        </Button>
      </PageHeader>

      {error ? (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {!summary ? (
        <LoadingGrid />
      ) : (
        <>
          {!summary.configured ? (
            <div className="rounded-2xl border border-border/70 bg-muted/30 p-4 text-sm text-muted-foreground">
              Database snapshots are not configured yet, so analytics are showing zero-value defaults.
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="MTTU"
              value={`${metrics?.mttuMinutes ?? 0} min`}
              icon={TimerReset}
              accent="info"
              description="Mean minutes from operator wait to first unblocked observation."
            />
            <MetricCard
              title="Unblock rate"
              value={`${Math.round((metrics?.unblockRate ?? 0) * 100)}%`}
              icon={Gauge}
              accent="success"
              description="Share of sessions that left a waiting-on-operator state."
            />
            <MetricCard
              title="Snapshot sessions"
              value={metrics?.totalSessions ?? 0}
              icon={BarChart3}
              accent="primary"
              description="Current Jules session snapshots included in the summary."
            />
            <MetricCard
              title="Quota used"
              value={`${metrics?.quotaForecast.percentUsed ?? 0}%`}
              icon={AlertTriangle}
              accent={metrics?.quotaForecast.isOverLimit ? "destructive" : "warning"}
              description={`${metrics?.quotaForecast.remaining ?? 0} quota units remain in the forecast window.`}
            />
            <MetricCard
              title="Workflow health"
              value={`${Math.round((metrics?.workflowHealth?.successRate ?? 0) * 100)}%`}
              icon={Workflow}
              accent="success"
              description={`${metrics?.workflowHealth?.completed ?? 0}/${metrics?.workflowHealth?.totalRuns ?? 0} durable workflow runs completed.`}
            />
            <MetricCard
              title="Webhook volume"
              value={(metrics?.webhookVolume?.totalEvents ?? 0) + (metrics?.webhookVolume?.totalInvocations ?? 0)}
              icon={Webhook}
              accent={(metrics?.webhookVolume?.failed ?? 0) > 0 ? "warning" : "info"}
              description={`${metrics?.webhookVolume?.failed ?? 0} failed ingress records across webhooks and integrations.`}
            />
            <MetricCard
              title="PR merge lag"
              value={`${metrics?.prMergeLag?.averageHours ?? 0}h`}
              icon={GitPullRequest}
              accent="primary"
              description={`${metrics?.prMergeLag?.count ?? 0} GitHub PRs measured when GITHUB_TOKEN is configured.`}
            />
            <MetricCard
              title="Sync lag SLO"
              value={
                metrics?.syncLagSlo?.lagSeconds === null || metrics?.syncLagSlo?.lagSeconds === undefined
                  ? "n/a"
                  : `${Math.round((metrics?.syncLagSlo.lagSeconds ?? 0) / 60)}m`
              }
              icon={Gauge}
              accent={metrics?.syncLagSlo?.isBreached ? "destructive" : "success"}
              description={
                metrics?.syncLagSlo?.isBreached
                  ? "Snapshot sync is outside the 15 minute SLO."
                  : "Snapshot sync is within the configured 15 minute SLO."
              }
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-border/70 bg-card/85 shadow-token-sm">
              <CardHeader>
                <CardTitle>Failure mix</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {failureCategories.length > 0 ? (
                  failureCategories.map(([category, count]) => (
                    <div
                      key={category}
                      className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/25 px-3 py-2"
                    >
                      <span>{category}: {count}</span>
                      <span className="text-muted-foreground">
                        {metrics?.failureMix.total ? Math.round((count / metrics.failureMix.total) * 100) : 0}%
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-muted-foreground">No failed snapshots in the current summary.</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/70 bg-card/85 shadow-token-sm">
              <CardHeader>
                <CardTitle>Repo cohorts</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {topRepo ? (
                  (metrics?.repoCohorts ?? []).slice(0, 5).map((cohort) => (
                    <div
                      key={cohort.repo}
                      className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/25 px-3 py-2"
                    >
                      <span>{cohort.repo}</span>
                      <span className="text-muted-foreground">
                        {cohort.total} sessions · {Math.round(cohort.failureRate * 100)}% failed ·{" "}
                        {cohort.withPr} PRs
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-muted-foreground">No repository cohorts available yet.</p>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-border/70 bg-card/85 shadow-token-sm">
              <CardHeader>
                <CardTitle>Insight cards</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {(metrics?.promptFailureInsights ?? []).map((insight) => (
                  <div
                    key={insight.bucket}
                    className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/25 px-3 py-2"
                  >
                    <span>{insight.bucket} prompts</span>
                    <span className="text-muted-foreground">
                      {insight.failed}/{insight.total} failed · {Math.round(insight.failureRate * 100)}%
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-border/70 bg-card/85 shadow-token-sm">
              <CardHeader>
                <CardTitle>Anomaly signal</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  Latest failures: {metrics?.failureSpike.latest ?? 0}; baseline:{" "}
                  {(metrics?.failureSpike.baseline ?? 0).toFixed(1)}; threshold:{" "}
                  {metrics?.failureSpike.threshold ?? 0}x.
                </p>
                <p>
                  {metrics?.failureSpike.isSpike
                    ? "Failure spike detected. Review recent failed sessions and integrations."
                    : "No failure spike detected in the current daily window."}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="border-dashed border-border/80 bg-card/75 shadow-token-sm">
            <CardHeader>
              <CardTitle>Ranking debug</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm md:grid-cols-2">
              {Object.entries(rankingWeights).map(([key, value]) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/25 px-3 py-2"
                >
                  <span>{key}</span>
                  <span className="font-mono">
                    {value}{" "}
                    <span className="text-muted-foreground">
                      base {DEFAULT_RANKING_V2_WEIGHTS[key as keyof typeof DEFAULT_RANKING_V2_WEIGHTS]}
                    </span>
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-dashed border-border/80 bg-card/75 shadow-token-sm">
            <CardHeader>
              <CardTitle>Similar failure search</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4" />
                <code className="rounded bg-muted px-2 py-1">
                  /api/analytics/similar-failures?q=npm%20peer%20dep
                </code>
              </div>
              <p>
                Uses the generated PostgreSQL tsvector column on <code>failReasonRaw</code> for O6
                similar-failure lookup.
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
