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
import Link from "next/link"
import React, { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { SessionsOverTimeChart, SessionStatusChart } from "@/components/dashboard-charts"
import { SessionStatus } from "@/components/session-status"
import { PageHeader } from "@/components/page-header"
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

// Constants
const ACTIVE_STATES = new Set([
  "QUEUED",
  "PLANNING",
  "IN_PROGRESS",
  "AWAITING_PLAN_APPROVAL",
  "AWAITING_USER_FEEDBACK",
])

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
})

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
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </CardContent>
    </Card>
  )
}

function NoApiKeyState() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-4 animate-in fade-in-50">
      <div className="rounded-full bg-muted p-4">
        <AlertCircle className="h-10 w-10 text-muted-foreground" />
      </div>
      <div>
        <h2 className="text-2xl font-bold">API Key Required</h2>
        <p className="text-muted-foreground max-w-md mt-2">
          Connect your Jules API key to start managing sessions and workflows.
        </p>
      </div>
      <Link href="/settings">
        <Button size="lg">Configure API Key</Button>
      </Link>
    </div>
  )
}

function DashboardContent() {
    const client = getJulesClient()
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
                onClick: () => (window.location.href = `/sessions/${sessionId}`),
                },
            })
            }
        }

        newSessionMap[sessionId] = session
        })

        prevSessionsRef.current = newSessionMap
    }, [data?.sessions])

    const { activeSessions, completedCount, failedCount, prsCreated } = useMemo(() => {
        const active: Session[] = []
        let completed = 0
        let failed = 0
        let prs = 0

        for (const s of sessions) {
        if (ACTIVE_STATES.has(s.state)) {
            active.push(s)
        }
        if (s.state === "COMPLETED") completed++
        if (s.state === "FAILED") failed++
        if (s.outputs?.[0]?.pullRequest) prs++
        }

        return {
        activeSessions: active,
        completedCount: completed,
        failedCount: failed,
        prsCreated: prs,
        }
    }, [sessions])

    const sessionChartData = useMemo(() => buildSessionChartData(sessions), [sessions])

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

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <MetricCard
                    title="Active Sessions"
                    value={activeSessions.length}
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
                    value={prsCreated}
                    icon={GitPullRequest}
                    description="Total contributions"
                />
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                <div className="col-span-4">
                    <SessionsOverTimeChart
                        data={sessionChartData.overTime}
                        hasData={sessionChartData.hasOverTimeData}
                    />
                </div>
                <div className="col-span-3">
                    <SessionStatusChart data={sessionChartData.statusDistribution} />
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                <Card className="col-span-4 lg:col-span-7">
                    <CardHeader>
                        <CardTitle>Recent Activity</CardTitle>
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
                        ) : (
                            <div className="flex h-[100px] items-center justify-center text-muted-foreground">
                                No sessions found.
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}

export default function DashboardPage() {
  const hasKey = typeof window !== "undefined" && hasApiKey()

  if (!hasKey) {
    return <NoApiKeyState />
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Dashboard"
        description="Overview of your automation activity."
      >
        <Link href="/sessions/new">
          <Button>
            <Play className="mr-2 h-4 w-4" /> New Session
          </Button>
        </Link>
      </PageHeader>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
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
