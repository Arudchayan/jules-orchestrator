"use client"

import { useQuery } from "@tanstack/react-query"
import {
  BarChart3,
  CheckCircle2,
  Clock,
  DollarSign,
  GitBranch,
  GitPullRequest,
  Layers,
  Lightbulb,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Webhook,
  XCircle,
  Zap,
} from "lucide-react"
import dynamic from "next/dynamic"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"

// Dynamic import for Recharts to reduce initial bundle size (~500KB)
const AreaChart = dynamic(() => import("recharts").then(mod => ({ default: mod.AreaChart })), { ssr: false })
const Area = dynamic(() => import("recharts").then(mod => ({ default: mod.Area })), { ssr: false })
const XAxis = dynamic(() => import("recharts").then(mod => ({ default: mod.XAxis })), { ssr: false })
const YAxis = dynamic(() => import("recharts").then(mod => ({ default: mod.YAxis })), { ssr: false })
const CartesianGrid = dynamic(() => import("recharts").then(mod => ({ default: mod.CartesianGrid })), { ssr: false })
const Tooltip = dynamic(() => import("recharts").then(mod => ({ default: mod.Tooltip })), { ssr: false })
const ResponsiveContainer = dynamic(() => import("recharts").then(mod => ({ default: mod.ResponsiveContainer })), { ssr: false })
const PieChart = dynamic(() => import("recharts").then(mod => ({ default: mod.PieChart })), { ssr: false })
const Pie = dynamic(() => import("recharts").then(mod => ({ default: mod.Pie })), { ssr: false })
const Cell = dynamic(() => import("recharts").then(mod => ({ default: mod.Cell })), { ssr: false })
const BarChart = dynamic(() => import("recharts").then(mod => ({ default: mod.BarChart })), { ssr: false })
const Bar = dynamic(() => import("recharts").then(mod => ({ default: mod.Bar })), { ssr: false })
const Legend = dynamic(() => import("recharts").then(mod => ({ default: mod.Legend })), { ssr: false })

interface AnalyticsData {
  period: {
    days: number
    startDate: string
    endDate: string
  }
  sessions: {
    total: number
    active: number
    completed: number
    failed: number
    successRate: number
    avgDurationSeconds: number
    prsCreated: number
  }
  usage: {
    totalTokens: number
    estimatedCost: number
    spikeDays: number
  }
  byTrigger: Record<string, number>
  dailyBreakdown: Array<{
    date: string
    created: number
    completed: number
    failed: number
    prs: number
  }>
  integrationEvents: Record<string, number>
  workflows: {
    total: number
    completed: number
    failed: number
    running: number
  }
}

function MetricCard({
  title,
  value,
  change,
  icon: Icon,
  color,
}: {
  title: string
  value: string | number
  change?: { value: number; label: string }
  icon: React.ElementType
  color: string
}) {
  return (
    <Card>
      <CardContent className="p-3 md:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs md:text-sm text-muted-foreground truncate">{title}</p>
            <p className="text-xl md:text-3xl font-bold mt-0.5 md:mt-1">{value}</p>
            {change && (
              <p
                className={`text-[10px] md:text-xs mt-0.5 md:mt-1 flex items-center gap-1 ${change.value >= 0 ? "text-emerald-500" : "text-destructive"
                  }`}
              >
                {change.value >= 0 ? (
                  <TrendingUp className="h-3 w-3 shrink-0" />
                ) : (
                  <TrendingDown className="h-3 w-3 shrink-0" />
                )}
                {change.value >= 0 ? "+" : ""}
                {change.value}% {change.label}
              </p>
            )}
          </div>
          <div
            className={`flex h-10 w-10 md:h-14 md:w-14 shrink-0 items-center justify-center rounded-xl md:rounded-2xl bg-gradient-to-br ${color}`}
          >
            <Icon className="h-5 w-5 md:h-7 md:w-7 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))", "hsl(var(--primary))"]

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`
}

// Optimization: Shared formatters to prevent parsing locale on every chart tick/render
const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })
const numberFormatter = new Intl.NumberFormat()

export default function AnalyticsPage() {
  const { data, isLoading, refetch } = useQuery<AnalyticsData>({
    queryKey: ["analytics"],
    queryFn: async () => {
      const response = await fetch("/api/analytics?days=30")
      if (!response.ok) throw new Error("Failed to fetch analytics")
      return response.json()
    },
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Failed to load analytics</p>
      </div>
    )
  }

  const triggerData = Object.entries(data.byTrigger).map(([name, value]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    value,
  }))

  const eventData = Object.entries(data.integrationEvents)
    .map(([name, value]) => ({
      name: name.replace(/\./g, " ").replace(/_/g, " "),
      value,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)

  return (
    <div className="flex flex-col gap-6 p-0">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-muted-foreground text-sm md:text-base mt-1">
            Session metrics and insights for the last {data.period.days} days
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()} size="sm" className="self-start sm:self-auto">
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
        <MetricCard
          title="Total Sessions"
          value={data.sessions.total}
          icon={Zap}
          color="from-primary to-primary/80 shadow-lg"
        />
        <MetricCard
          title="Success Rate"
          value={`${data.sessions.successRate}%`}
          icon={CheckCircle2}
          color="from-emerald-500 to-teal-600 shadow-lg"
        />
        <MetricCard
          title="PRs Created"
          value={data.sessions.prsCreated}
          icon={GitPullRequest}
          color="from-amber-500 to-orange-600 shadow-lg"
        />
        <MetricCard
          title="Avg Duration"
          value={formatDuration(data.sessions.avgDurationSeconds)}
          icon={Clock}
          color="from-blue-500 to-cyan-600 shadow-lg"
        />
      </div>

      {/* Session Status & Usage */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-6">
        <MetricCard
          title="Completed"
          value={data.sessions.completed}
          icon={CheckCircle2}
          color="from-emerald-500 to-green-600 shadow-lg"
        />
        <MetricCard
          title="Failed"
          value={data.sessions.failed}
          icon={XCircle}
          color="from-destructive to-red-600 shadow-lg"
        />
        <MetricCard
          title="Est. Cost"
          value={`$${data.usage.estimatedCost.toFixed(2)}`}
          icon={DollarSign}
          color="from-violet-500 to-purple-600 shadow-lg"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6">
        {/* Sessions Over Time */}
        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="flex items-center gap-2 text-sm md:text-base">
              <BarChart3 className="h-4 w-4 md:h-5 md:w-5 text-primary" />
              Sessions Over Time
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="h-[220px] md:h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.dailyBreakdown}>
                  <defs>
                    <linearGradient id="colorCreated" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="date"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                    tickFormatter={(value) => dateFormatter.format(new Date(value))}
                  />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "0.5rem",
                    }}
                    labelStyle={{ color: "hsl(var(--popover-foreground))" }}
                    itemStyle={{ color: "hsl(var(--popover-foreground))" }}
                  />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="created"
                    stroke="hsl(var(--primary))"
                    fillOpacity={1}
                    fill="url(#colorCreated)"
                    name="Created"
                  />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    stroke="hsl(var(--chart-2))"
                    fillOpacity={1}
                    fill="url(#colorCompleted)"
                    name="Completed"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Trigger Distribution */}
        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="flex items-center gap-2 text-sm md:text-base">
              <Webhook className="h-4 w-4 md:h-5 md:w-5 text-amber-500" />
              Sessions by Trigger
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="h-[220px] md:h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={triggerData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {triggerData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "0.5rem",
                    }}
                    labelStyle={{ color: "hsl(var(--popover-foreground))" }}
                    itemStyle={{ color: "hsl(var(--popover-foreground))" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Integration Events */}
        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="flex items-center gap-2 text-sm md:text-base">
              <GitBranch className="h-4 w-4 md:h-5 md:w-5 text-purple-500" />
              Integration Events
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="h-[220px] md:h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eventData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    width={120}
                    tickFormatter={(value) => value.length > 15 ? value.slice(0, 15) + "..." : value}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "0.5rem",
                    }}
                    labelStyle={{ color: "hsl(var(--popover-foreground))" }}
                    itemStyle={{ color: "hsl(var(--popover-foreground))" }}
                  />
                  <Bar dataKey="value" fill="hsl(var(--chart-4))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Workflow Stats */}
        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="flex items-center gap-2 text-sm md:text-base">
              <GitBranch className="h-4 w-4 md:h-5 md:w-5 text-emerald-500" />
              Workflow Runs
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border bg-muted/50">
                <p className="text-sm text-muted-foreground">Total Runs</p>
                <p className="text-2xl font-bold mt-1">{data.workflows.total}</p>
              </div>
              <div className="p-4 rounded-xl border bg-emerald-500/10 border-emerald-500/30">
                <p className="text-sm text-emerald-600 dark:text-emerald-400">Completed</p>
                <p className="text-2xl font-bold mt-1 text-emerald-500">
                  {data.workflows.completed}
                </p>
              </div>
              <div className="p-4 rounded-xl border bg-destructive/10 border-destructive/30">
                <p className="text-sm text-destructive">Failed</p>
                <p className="text-2xl font-bold mt-1 text-destructive">{data.workflows.failed}</p>
              </div>
              <div className="p-4 rounded-xl border bg-amber-500/10 border-amber-500/30">
                <p className="text-sm text-amber-600 dark:text-amber-400">Running</p>
                <p className="text-2xl font-bold mt-1 text-amber-500">{data.workflows.running}</p>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Success Rate</span>
                <span className="font-medium">
                  {data.workflows.total > 0
                    ? Math.round(
                      (data.workflows.completed /
                        (data.workflows.completed + data.workflows.failed)) *
                      100
                    )
                    : 0}
                  %
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-500"
                  style={{
                    width: `${data.workflows.total > 0
                      ? (data.workflows.completed /
                        (data.workflows.completed + data.workflows.failed)) *
                      100
                      : 0
                      }%`,
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Token Usage */}
      <Card>
        <CardHeader>
          <CardTitle>Usage Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-5 gap-3 md:gap-6">
            <div>
              <p className="text-sm text-muted-foreground">Total Tokens Used</p>
              <p className="text-2xl font-bold mt-1">
                {numberFormatter.format(data.usage.totalTokens)}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Estimated Cost</p>
              <p className="text-2xl font-bold mt-1">${data.usage.estimatedCost.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Avg Tokens per Session</p>
              <p className="text-2xl font-bold mt-1">
                {data.sessions.total > 0
                  ? numberFormatter.format(Math.round(data.usage.totalTokens / data.sessions.total))
                  : 0}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Cost per Session</p>
              <p className="text-2xl font-bold mt-1">
                ${data.sessions.total > 0 ? (data.usage.estimatedCost / data.sessions.total).toFixed(3) : "0.00"}
              </p>
            </div>
            <div
              className={`rounded-xl border p-4 ${data.usage.spikeDays > 0
                ? "border-amber-500/40 bg-amber-500/10"
                : "border-border bg-muted/50"
                }`}
            >
              <p className="text-sm text-muted-foreground">Usage Spikes</p>
              <p className="text-2xl font-bold mt-1">{data.usage.spikeDays}</p>
              <p className="text-xs text-muted-foreground mt-1">Days above threshold</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cost Insights */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            Cost Insights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
            <div className="rounded-xl border p-4">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Zap className="h-5 w-5" />
                </div>
                <p className="font-semibold">Model swaps</p>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Route low-complexity sessions to smaller models to reduce spend without
                impacting throughput.
              </p>
              <div className="mt-3 text-xs text-muted-foreground">
                Suggested: fallback to GPT-4.1 mini for <span className="font-medium">routine PRs</span>.
              </div>
            </div>
            <div className="rounded-xl border p-4">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Layers className="h-5 w-5" />
                </div>
                <p className="font-semibold">Caching</p>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Cache diff summaries and dependency scans to avoid reprocessing in repeat
                runs.
              </p>
              <div className="mt-3 text-xs text-muted-foreground">
                Suggested: cache <span className="font-medium">repo context for 24h</span>.
              </div>
            </div>
            <div className="rounded-xl border p-4">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400">
                  <GitPullRequest className="h-5 w-5" />
                </div>
                <p className="font-semibold">Batching</p>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Group smaller changes into a single analysis pass to amortize context
                tokens.
              </p>
              <div className="mt-3 text-xs text-muted-foreground">
                Suggested: batch <span className="font-medium">lint + tests</span> in one run.
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
