"use client"

import { useQuery } from "@tanstack/react-query"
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
import React, { useEffect, useMemo, useRef, useSyncExternalStore } from "react"
import { toast } from "sonner"

import { SessionStatus } from "@/components/session-status"
import { PageHeader } from "@/components/page-header"
import { AssistantPanel } from "@/components/assistant-panel"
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
import { Spinner } from "@/components/ui/spinner"
import { getJulesClient, getSessionId, hasApiKey, type Session } from "@/lib/jules-api"
import { buildSessionChartData } from "@/lib/session-charts"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AutopilotDashboard } from "@/components/autopilot-dashboard"

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
})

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
}: {
  title: string
  value: string | number
  icon: React.ElementType
  description?: string
  className?: string
}) {
  return (
    <Card className={`border-border/70 bg-card/85 shadow-sm shadow-black/5 transition-all hover:-translate-y-0.5 hover:shadow-md ${className ?? ""}`}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 md:p-5 md:pb-3">
        <div className="space-y-1">
          <CardTitle className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {title}
          </CardTitle>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-sm shadow-black/5">
          <Icon className="h-4 w-4" />
        </span>
      </CardHeader>
      <CardContent className="space-y-2 p-4 pt-0 md:p-5 md:pt-0">
        <div className="text-2xl font-semibold tracking-tight md:text-3xl">{value}</div>
        {description && (
          <p className="text-xs leading-5 text-muted-foreground md:text-sm">{description}</p>
        )}
      </CardContent>
    </Card>
  )
}

function NoApiKeyState() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center rounded-[2rem] border border-border/70 bg-[linear-gradient(180deg,hsl(var(--card))_0%,hsl(var(--background))_100%)] p-8 text-center shadow-sm shadow-black/5 animate-in fade-in-50">
      <div className="rounded-2xl border border-border/80 bg-muted/60 p-4 shadow-sm shadow-black/5">
        <AlertCircle className="h-10 w-10 text-muted-foreground" />
      </div>
      <div className="mt-6 space-y-3">
        <span className="inline-flex items-center rounded-full border border-border/70 bg-muted/55 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Setup required
        </span>
        <h1 className="text-3xl font-semibold tracking-tight">Connect your Jules account</h1>
        <p className="mx-auto max-w-xl text-base leading-7 text-muted-foreground">
          Add your Jules API key to unlock dashboards, sessions, workflows, and automation controls.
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
    const { data, isLoading, isError, error, refetch } = useQuery({
        queryKey: ["sessions", "dashboard"],
        queryFn: () => client?.listSessions(50) || Promise.resolve({ sessions: [] }),
        enabled: !!client,
        refetchInterval: 30000,
    })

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

    // Optimization: Calculate stats and chart data in one pass inside buildSessionChartData
    const sessionChartData = useMemo(() => buildSessionChartData(sessions), [sessions])
    const { activeCount, completedCount, failedCount, prsCreatedCount } = sessionChartData.summary

    return (
        <div className="flex flex-col gap-6">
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

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
                <section className="rounded-[1.75rem] border border-border/70 bg-[linear-gradient(180deg,hsl(var(--card))_0%,hsl(var(--background))_100%)] p-5 shadow-sm shadow-black/5 md:p-6">
                    <div className="max-w-2xl space-y-3">
                        <span className="inline-flex items-center rounded-full border border-border/70 bg-muted/55 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                            Operational snapshot
                        </span>
                        <h2 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                            Track what is running now, what shipped cleanly, and where automation needs attention.
                        </h2>
                        <p className="text-sm leading-7 text-muted-foreground md:text-base">
                            Session activity refreshes automatically so the team can scan throughput, failure pressure, and output momentum without diving into each run.
                        </p>
                    </div>

                    <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <MetricCard
                            title="Active Sessions"
                            value={activeCount}
                            icon={Zap}
                            description="Currently running across the workspace"
                            className="xl:col-span-2"
                        />
                        <MetricCard
                            title="Completed"
                            value={completedCount}
                            icon={CheckCircle2}
                            description="Successful runs in the last 7 days"
                        />
                        <MetricCard
                            title="PRs Created"
                            value={prsCreatedCount}
                            icon={GitPullRequest}
                            description="Pull requests opened from sessions"
                        />
                        <MetricCard
                            title="Failed"
                            value={failedCount}
                            icon={XCircle}
                            description="Runs that need follow-up or retries"
                            className="sm:col-span-2 xl:col-span-1"
                        />
                        <div className="rounded-[1.5rem] border border-border/70 bg-muted/40 p-4 shadow-sm shadow-black/5 sm:col-span-2 xl:col-span-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <p className="text-sm font-medium text-foreground">Recent session flow</p>
                                    <p className="text-sm text-muted-foreground">
                                        Use the charts below to spot approval bottlenecks, delivery slowdowns, or rising failure clusters.
                                    </p>
                                </div>
                                <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/85 px-3 py-1.5 text-xs text-muted-foreground shadow-sm shadow-black/5">
                                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                                    Auto-refresh every 30 seconds
                                </span>
                            </div>
                        </div>
                    </div>
                </section>

                <AssistantPanel
                    title="Assistant panel"
                    description="Stay on top of the busiest work with quick summaries, explanations, and next-step prompts."
                    contextLabel="Dashboard"
                />
            </div>

            <div className="grid gap-4 lg:grid-cols-7">
                <div className="lg:col-span-4">
                    <SessionsOverTimeChart
                        data={sessionChartData.overTime}
                        hasData={sessionChartData.hasOverTimeData}
                    />
                </div>
                <div className="lg:col-span-3">
                    <SessionStatusChart data={sessionChartData.statusDistribution} />
                </div>
            </div>

            <section className="rounded-[1.75rem] border border-border/70 bg-card/85 shadow-sm shadow-black/5">
                <div className="flex flex-col gap-4 border-b border-border/70 px-5 py-5 md:flex-row md:items-end md:justify-between md:px-6">
                    <div className="space-y-1.5">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                            Recent activity
                        </p>
                        <h2 className="text-xl font-semibold tracking-tight text-foreground">Latest automation sessions</h2>
                        <p className="text-sm leading-6 text-muted-foreground">
                            Keep an eye on the most recent runs before jumping into deeper session detail.
                        </p>
                    </div>
                    <Button variant="outline" size="sm" asChild className="rounded-xl">
                      <Link href="/sessions">View all</Link>
                    </Button>
                </div>
                <div className="px-3 py-3 md:px-4 md:py-4">
                    {isLoading ? (
                        <div className="flex h-[200px] items-center justify-center">
                            <Spinner />
                        </div>
                    ) : sessions.length > 0 ? (
                        <>
                            <div className="flex sm:hidden flex-col gap-3">
                                {sessions.slice(0, 5).map((session) => (
                                    <Link
                                        key={getSessionId(session)}
                                        href={`/sessions/${getSessionId(session)}`}
                                        className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/70 p-4 shadow-sm shadow-black/5 transition-colors hover:bg-muted/40"
                                    >
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-sm truncate">
                                                {session.title || "Untitled Session"}
                                            </p>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                {dateFormatter.format(new Date(session.createTime))}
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
                                                {dateFormatter.format(new Date(session.createTime))}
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
        </div>
    )
}

export default function DashboardPage() {
  const hasKey = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("storage", onStoreChange)
      return () => window.removeEventListener("storage", onStoreChange)
    },
    () => hasApiKey(),
    () => false
  )

  if (!hasKey) {
    return <NoApiKeyState />
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        eyebrow="Overview"
        description="A clearer command surface for active delivery, automation health, and recent work across the workspace."
      >
        <Button asChild className="rounded-xl">
          <Link href="/sessions/new">
            <Play className="mr-2 h-4 w-4" /> New Session
          </Link>
        </Button>
      </PageHeader>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid h-11 w-full max-w-md grid-cols-2 rounded-full border border-border/70 bg-card/75 p-1 shadow-sm shadow-black/5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="autopilot">Autopilot</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
            <DashboardContent />
        </TabsContent>
        <TabsContent value="autopilot">
            <AutopilotDashboard />
        </TabsContent>
      </Tabs>
    </div>
  )
}
