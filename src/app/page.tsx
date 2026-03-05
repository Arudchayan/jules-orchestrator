"use client"

import { useQuery } from "@tanstack/react-query"
import {
  AlertCircle,
  CheckCircle2,
  GitPullRequest,
  Play,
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
}: {
  title: string
  value: string | number
  icon: React.ElementType
  description?: string
}) {
  return (
    <Card className="border-border/70 bg-card/80 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 md:pb-2 p-3 md:p-6">
        <CardTitle className="text-xs md:text-sm font-medium">{title}</CardTitle>
        <Icon className="h-3.5 w-3.5 md:h-4 md:w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
        <div className="text-xl md:text-2xl font-bold">{value}</div>
        {description && (
          <p className="text-[10px] md:text-xs text-muted-foreground">{description}</p>
        )}
      </CardContent>
    </Card>
  )
}

function NoApiKeyState() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center rounded-2xl border bg-card/70 p-8 text-center shadow-sm space-y-4 animate-in fade-in-50">
      <div className="rounded-full bg-muted p-4">
        <AlertCircle className="h-10 w-10 text-muted-foreground" />
      </div>
      <div>
        <h1 className="text-2xl font-bold">Connect your Jules account</h1>
        <p className="text-muted-foreground max-w-md mt-2">
          Add your Jules API key to unlock dashboards, sessions, workflows, and automation controls.
        </p>
      </div>
      <Button asChild size="lg">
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
            <AssistantPanel
                title="Assistant Panel"
                description="Stay on top of key activity with quick summaries and suggestions."
                contextLabel="Dashboard"
            />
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

            <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
                <MetricCard
                    title="Active Sessions"
                    value={activeCount}
                    icon={Zap}
                    description="Currently running"
                />
                <MetricCard
                    title="Completed"
                    value={completedCount}
                    icon={CheckCircle2}
                    description="Last 7 days"
                />
                <MetricCard
                    title="Failed"
                    value={failedCount}
                    icon={XCircle}
                    description="Last 7 days"
                />
                <MetricCard
                    title="PRs Created"
                    value={prsCreatedCount}
                    icon={GitPullRequest}
                    description="Total contributions"
                />
            </div>

            <div className="grid gap-3 md:gap-4 grid-cols-1 lg:grid-cols-7">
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

            <Card className="border-border/70">
                <CardHeader>
                    <div className="flex items-center justify-between gap-3">
                      <CardTitle>Recent Activity</CardTitle>
                      <Button variant="outline" size="sm" asChild>
                        <Link href="/sessions">View all</Link>
                      </Button>
                    </div>
                    <CardDescription>
                        Your recent automation sessions.
                    </CardDescription>
                </CardHeader>
                <CardContent>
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
                                        className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50 transition-colors"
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
                                    <TableRow>
                                        <TableHead className="w-[100px]">ID</TableHead>
                                        <TableHead>Title</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Created</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {sessions.slice(0, 5).map((session) => (
                                        <TableRow key={getSessionId(session)}>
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
                        <div className="flex h-[100px] items-center justify-center text-muted-foreground">
                            No sessions found.
                        </div>
                    )}
                </CardContent>
            </Card>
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
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Dashboard"
        description="Overview of your automation activity."
      >
        <Button asChild>
          <Link href="/sessions/new">
            <Play className="mr-2 h-4 w-4" /> New Session
          </Link>
        </Button>
      </PageHeader>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full max-w-md grid-cols-2">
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
