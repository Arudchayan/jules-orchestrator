"use client"

import {
  AlertCircle,
  CheckCircle2,
  GitPullRequest,
  Play,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter } from "next/navigation"
import React, { useEffect, useMemo, useRef } from "react"
import { toast } from "sonner"

import { SessionStatus } from "@/components/session-status"
import { ErrorBoundary } from "@/components/error-boundary"
import { PageHeader } from "@/components/page-header"
import { FleetSecurityCard } from "@/components/fleet-security-card"
import { FleetScorecard } from "@/components/fleet-scorecard"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { DEFAULT_LOCALE } from "@/lib/constants";
import { useJulesApiKeyConfigured } from "@/hooks/use-jules-api-key"
import { useJulesSessionsCatalog } from "@/hooks/use-jules-sessions-catalog"
import { getJulesClient, getSessionId, type Session } from "@/modules/jules-bridge"
import { buildSessionChartData } from "@/lib/session-charts"

const SessionsOverTimeChart = dynamic(
  () => import("@/components/dashboard-charts-client").then((mod) => mod.SessionsOverTimeChart),
  { ssr: false }
)

const SessionStatusChart = dynamic(
  () => import("@/components/dashboard-charts-client").then((mod) => mod.SessionStatusChart),
  { ssr: false }
)

function MetricCard({
  title,
  value,
  icon: Icon,
  description,
  className,
  accent = "primary",
  isLoading: metricLoading,
}: {
  title: string
  value: string | number
  icon: React.ElementType
  description?: string
  className?: string
  accent?: "primary" | "success" | "warning" | "destructive" | "info"
  /** First catalog fetch — avoid showing zeros as real totals. */
  isLoading?: boolean
}) {
  const accentClasses: Record<NonNullable<typeof accent>, string> = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
    destructive: "bg-destructive/10 text-destructive",
    info: "bg-info/10 text-info",
  }

  return (
    <Card className={`card-hover-lift border-border/70 bg-card-gradient shadow-token-sm ${className ?? ""}`}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 md:p-5 md:pb-3">
        <div className="space-y-1">
          <CardTitle className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {title}
          </CardTitle>
        </div>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl shadow-token-sm ${accentClasses[accent]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </CardHeader>
      <CardContent className="space-y-2 p-4 pt-0 md:p-5 md:pt-0">
        {metricLoading ? (
          <Skeleton className="h-9 w-24 rounded-lg md:h-10 md:w-28" aria-hidden />
        ) : (
          <div className="tabular-nums text-2xl font-semibold tracking-tight md:text-3xl">{value}</div>
        )}
        {description && (
          <p className="text-xs leading-5 text-muted-foreground md:text-sm">{description}</p>
        )}
      </CardContent>
    </Card>
  )
}

function FleetPulse({
  sessions,
  isLoading,
}: {
  sessions: readonly Session[]
  isLoading: boolean
}) {
  const total = sessions.length
  const attentionStates = new Set([
    "AWAITING_PLAN_APPROVAL",
    "AWAITING_USER_FEEDBACK",
    "FAILED",
  ])
  const attention = sessions.filter((session) => attentionStates.has(session.state)).length
  const completed = sessions.filter((session) => session.state === "COMPLETED").length
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0
  const updatedAt = React.useMemo(() => {
    if (sessions.length === 0) return null
    const latest = sessions.reduce((max, session) => {
      const time = Date.parse(session.updateTime)
      return Number.isFinite(time) && time > max ? time : max
    }, 0)
    return latest > 0 ? new Intl.DateTimeFormat("en", { timeStyle: "short" }).format(latest) : null
  }, [sessions])

  return (
    <section className="rounded-[1.5rem] border border-border/70 bg-card-gradient p-4 shadow-token-sm md:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="relative flex h-2.5 w-2.5" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-40" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
          </span>
          <div>
            <p className="ui-label-caps tracking-[0.18em] text-muted-foreground">Fleet pulse</p>
            <p className="mt-0.5 text-sm font-medium text-foreground">
              {isLoading ? "Synchronizing Jules catalog" : `${total} sessions tracked`}
              {updatedAt ? ` · last update ${updatedAt}` : ""}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 lg:min-w-[440px]">
          <div className="rounded-xl border border-border/70 bg-background/65 px-3.5 py-3">
            <p className="tabular-nums text-xl font-semibold text-foreground">{total}</p>
            <p className="text-xs text-muted-foreground">Catalog</p>
          </div>
          <div className="rounded-xl border border-warning/30 bg-warning/8 px-3.5 py-3">
            <p className="tabular-nums text-xl font-semibold text-warning">{attention}</p>
            <p className="text-xs text-muted-foreground">Needs attention</p>
          </div>
          <div className="rounded-xl border border-success/30 bg-success/8 px-3.5 py-3">
            <p className="tabular-nums text-xl font-semibold text-success">{completionRate}%</p>
            <p className="text-xs text-muted-foreground">Completed</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function NoApiKeyState() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center rounded-[2rem] border border-border/70 bg-card-gradient p-8 text-center shadow-token-sm animate-in fade-in-50">
      <div className="rounded-2xl border border-border/80 bg-muted/60 p-4 shadow-token-sm">
        <AlertCircle className="h-10 w-10 text-muted-foreground" />
      </div>
      <div className="mt-6 space-y-3">
        <span className="ui-label-caps inline-flex items-center rounded-full border border-border/70 bg-muted/55 px-3 py-1 tracking-[0.18em] text-muted-foreground">
          Setup required
        </span>
        <h1 className="text-3xl font-semibold tracking-tight">Connect your Jules account</h1>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          Add your Jules API key in Settings to load sessions and metrics.
        </p>
      </div>
      <Button asChild size="lg" className="mt-8 rounded-xl px-6">
        <Link href="/settings">Configure API Key</Link>
      </Button>
    </div>
  )
}

function DashboardContent() {
    const client = getJulesClient()
    const router = useRouter()
    const catalogQuery = useJulesSessionsCatalog(client)
    const dateFormatter = useMemo(
      () =>
        new Intl.DateTimeFormat(
          typeof window !== "undefined" && navigator.language ? navigator.language : DEFAULT_LOCALE,
          {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "numeric",
          },
        ),
      [],
    )
    const { data, isLoading, isError, error, refetch } = catalogQuery

    const sessions = useMemo(() => data?.sessions || [], [data?.sessions])
    const errorMessage = error instanceof Error ? error.message : "Unknown error"

    // Toast Notifications Logic
    const prevSessionsRef = useRef<Record<string, Session>>({})

    useEffect(() => {
        if (!data?.sessions) return

        const newSessionMap: Record<string, Session> = {}

        data.sessions.forEach((session) => {
        const sessionId = getSessionId(session)
        const prevSession = prevSessionsRef.current[sessionId]

        if (prevSession && prevSession.state !== session.state) {
            if (session.state === "COMPLETED") {
            toast.success(`Session "${session.title || sessionId}" completed!`)
            } else if (session.state === "FAILED") {
            toast.error(`Session "${session.title || sessionId}" failed`)
            } else if (session.state === "AWAITING_PLAN_APPROVAL") {
            toast.info(`Approval Required`, {
                description: `Session "${session.title || sessionId}" needs review.`,
                action: {
                label: "View",
                onClick: () => router.push(`/sessions/${sessionId}`),
                },
            })
            }
        }

        newSessionMap[sessionId] = session
        })

        prevSessionsRef.current = newSessionMap
    }, [data?.sessions, router])

    const sessionChartData = useMemo(
        () => buildSessionChartData([...sessions]),
        [sessions],
    )
    const { activeCount, completedCount, failedCount, prsCreatedCount } = sessionChartData.summary

    return (
        <div className="flex flex-col gap-6" aria-busy={isLoading}>
            {isLoading && (
                <div
                    role="status"
                    className="flex items-center gap-3 rounded-xl border border-border/70 border-l-[3px] border-l-primary bg-muted/20 px-4 py-3 shadow-token-sm"
                >
                    <span
                        className="h-2 w-2 shrink-0 rounded-full bg-primary motion-safe:animate-pulse"
                        aria-hidden
                    />
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                        Syncing Jules catalog
                    </p>
                    <span className="sr-only">Loading session metrics and lists. Totals are not final yet.</span>
                </div>
            )}

            {isError && (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive">
                    <div className="flex items-center gap-2 font-medium">
                        <AlertCircle className="h-4 w-4" />
                        Error loading data
                    </div>
                    <p className="mt-1 text-sm opacity-90">{errorMessage}</p>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => refetch()}>Retry</Button>
                </div>
            )}

            <FleetPulse sessions={sessions} isLoading={isLoading} />

            <FleetSecurityCard />

            <FleetScorecard sessions={sessions} />

            <div className="grid gap-4">
                <ErrorBoundary variant="compact">
                <section className="rounded-[1.75rem] border border-border/70 bg-card-gradient p-5 shadow-token-sm md:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-semibold tracking-tight text-foreground">Session throughput</h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                              Live totals from the Jules catalog with 7-day trend charts.
                            </p>
                        </div>
                        <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/85 px-3 py-1.5 text-xs text-muted-foreground shadow-token-sm">
                            <Sparkles className="h-3.5 w-3.5 text-primary" />
                            Auto-refresh
                        </span>
                    </div>

                    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <MetricCard
                            title="Active Sessions"
                            value={activeCount}
                            icon={Zap}
                            accent="primary"
                            className="xl:col-span-2"
                            isLoading={isLoading}
                            description="Sessions currently queued, planning, or in progress"
                        />
                        <MetricCard
                            title="Completed"
                            value={completedCount}
                            icon={CheckCircle2}
                            accent="success"
                            isLoading={isLoading}
                            description="Sessions that reached a completed state"
                        />
                        <MetricCard
                            title="PRs Created"
                            value={prsCreatedCount}
                            icon={GitPullRequest}
                            accent="info"
                            isLoading={isLoading}
                            description="Pull requests opened from agent runs"
                        />
                        <MetricCard
                            title="Failed"
                            value={failedCount}
                            icon={XCircle}
                            accent="destructive"
                            className="sm:col-span-2 xl:col-span-1"
                            isLoading={isLoading}
                            description="Sessions that ended in a failed state"
                        />
                        <div className="rounded-[1.5rem] border border-border/70 bg-muted/30 p-4 shadow-token-sm sm:col-span-2 xl:col-span-3 ui-surface-inset">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="text-sm font-medium text-foreground">Session trends</p>
                                <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/85 px-3 py-1.5 text-xs text-muted-foreground shadow-token-sm">
                                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                                    Auto-refresh
                                </span>
                            </div>
                            {isLoading && (
                                <div className="mt-4 space-y-2" aria-hidden>
                                    <Skeleton className="h-2 w-full max-w-md rounded-full opacity-70" />
                                    <Skeleton className="h-2 w-4/5 max-w-sm rounded-full opacity-50" />
                                </div>
                            )}
                        </div>
                    </div>
                </section>
                </ErrorBoundary>
            </div>

            <ErrorBoundary variant="compact">
            <div className="grid min-w-0 gap-4 lg:grid-cols-7">
                <div className="min-w-0 lg:col-span-4">
                    <SessionsOverTimeChart
                        data={sessionChartData.overTime}
                        hasData={sessionChartData.hasOverTimeData}
                        isCatalogLoading={isLoading}
                    />
                </div>
                <div className="min-w-0 lg:col-span-3">
                    <SessionStatusChart
                        data={sessionChartData.statusDistribution}
                        isCatalogLoading={isLoading}
                    />
                </div>
            </div>
            </ErrorBoundary>

            <ErrorBoundary variant="compact">
            <section className="rounded-[1.75rem] border border-border/70 bg-card/85 shadow-token-sm">
                <div className="flex flex-col gap-4 border-b border-border/70 px-5 py-5 md:flex-row md:items-end md:justify-between md:px-6">
                    <div className="space-y-1">
                        <h2 className="text-xl font-semibold tracking-tight text-foreground">Recent sessions</h2>
                    </div>
                    <Button variant="outline" size="sm" asChild className="rounded-xl">
                      <Link href="/inbox">View all</Link>
                    </Button>
                </div>
                <div className="px-3 py-3 md:px-4 md:py-4">
                    {isLoading ? (
                        <div className="space-y-3 p-2">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <div key={i} className="flex items-center gap-3">
                              <Skeleton className="h-12 flex-1 rounded-2xl" />
                            </div>
                          ))}
                        </div>
                    ) : sessions.length > 0 ? (
                        <>
                            <div className="flex sm:hidden flex-col gap-3">
                                {sessions.slice(0, 5).map((session) => (
                                    <Link
                                        key={getSessionId(session)}
                                        href={`/sessions/${getSessionId(session)}`}
                                        className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/70 p-4 shadow-token-sm transition-colors hover:bg-muted/40"
                                    >
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-sm truncate">
                                                {session.title || "Untitled Session"}
                                            </p>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                {dateFormatter.format(Date.parse(session.createTime))}
                                            </p>
                                        </div>
                                        <SessionStatus state={session.state} />
                                    </Link>
                                ))}
                            </div>
                            <div className="hidden sm:block">
                                <Table>
                                <TableHeader>
                                    <TableRow className="border-border/70">
                                        <TableHead className="w-[100px]">ID</TableHead>
                                        <TableHead>Title</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Created</TableHead>
                                    </TableRow>
                                </TableHeader>
                                    <TableBody>
                                        {sessions.slice(0, 5).map((session) => (
                                            <TableRow key={getSessionId(session)} className="border-border/70 hover:bg-muted/30">
                                                <TableCell className="font-mono text-xs text-muted-foreground">
                                                    {getSessionId(session).substring(0, 8)}
                                                </TableCell>
                                            <TableCell className="font-medium">
                                                <Link href={`/sessions/${getSessionId(session)}`} className="hover:underline">
                                                    {session.title || "Untitled Session"}
                                                </Link>
                                            </TableCell>
                                            <TableCell>
                                                <SessionStatus state={session.state} />
                                            </TableCell>
                                            <TableCell className="text-right text-muted-foreground text-xs">
                                                {dateFormatter.format(Date.parse(session.createTime))}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            </div>
                        </>
                    ) : (
                        <div className="flex h-[120px] items-center justify-center text-sm text-muted-foreground">
                            No sessions found.
                        </div>
                    )}
                </div>
            </section>
            </ErrorBoundary>
        </div>
    )
}

export default function DashboardPage() {
  const hasKey = useJulesApiKeyConfigured()

  if (!hasKey) {
    return <NoApiKeyState />
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" eyebrow="Overview">
        <Button asChild className="rounded-xl">
          <Link href="/sessions/new">
            <Play className="mr-2 h-4 w-4" /> New Session
          </Link>
        </Button>
      </PageHeader>

      <DashboardContent />
    </div>
  )
}
