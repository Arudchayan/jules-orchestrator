"use client"

import { useQuery } from "@tanstack/react-query"
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  GitBranch,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from "lucide-react"
import dynamic from "next/dynamic"
import { useSearchParams, useRouter } from "next/navigation"
import { Suspense, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"

// Dynamic import for Recharts
const AreaChart = dynamic(() => import("recharts").then(mod => ({ default: mod.AreaChart })), { ssr: false })
const Area = dynamic(() => import("recharts").then(mod => ({ default: mod.Area })), { ssr: false })
const XAxis = dynamic(() => import("recharts").then(mod => ({ default: mod.XAxis })), { ssr: false })
const YAxis = dynamic(() => import("recharts").then(mod => ({ default: mod.YAxis })), { ssr: false })
const CartesianGrid = dynamic(() => import("recharts").then(mod => ({ default: mod.CartesianGrid })), { ssr: false })
const Tooltip = dynamic(() => import("recharts").then(mod => ({ default: mod.Tooltip })), { ssr: false })
const ResponsiveContainer = dynamic(() => import("recharts").then(mod => ({ default: mod.ResponsiveContainer })), { ssr: false })

// Optimization: Shared formatters to prevent parsing locale on every chart tick/render
const dateFormatterShort = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const dateFormatter = new Intl.DateTimeFormat()

interface RepoSummary {
  owner: string
  name: string
  latestScore: number | null
  lastMeasured: string
}

interface HealthOverviewResponse {
  repos: RepoSummary[]
}

interface RepoHealthDetail {
  repo: string
  branch: string
  latest: {
    score: number
    testCoverage: number
    lintErrors: number
    typeErrors: number
    trend: "improving" | "stable" | "declining"
    measuredAt: string
  } | null
  history: Array<{
    date: string
    score: number
    breakdown: {
      codeQuality: number
      testCoverage: number
    }
  }>
  degradation: {
    degraded: boolean
    scoreDrop: number
    issues: Array<{
      severity: "critical" | "warning" | "info"
      category: string
      message: string
      suggestion?: string
    }>
  } | null
}

interface CustomMetricDefinition {
  id: string
  name: string
  key: string
  type: string
  unit: string
  aggregation: string
  description: string
}

function HealthScoreCard({
  score,
  trend,
  label = "Health Score"
}: {
  score: number
  trend?: string
  label?: string
}) {
  const getColor = (s: number) => {
    if (s >= 80) return "text-emerald-500"
    if (s >= 60) return "text-amber-500"
    return "text-destructive"
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div className={`text-3xl font-bold ${getColor(score)}`}>
            {score}
          </div>
          {trend && (
            <div className={`flex items-center text-sm ${
              trend === "improving" ? "text-emerald-500" :
              trend === "declining" ? "text-destructive" :
              "text-muted-foreground"
            }`}>
              {trend === "improving" ? <TrendingUp className="mr-1 h-4 w-4" /> :
               trend === "declining" ? <TrendingDown className="mr-1 h-4 w-4" /> :
               <Activity className="mr-1 h-4 w-4" />}
              {trend.charAt(0).toUpperCase() + trend.slice(1)}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function RepoDetail({ owner, repo }: { owner: string; repo: string }) {
  const { data, isLoading, error } = useQuery<RepoHealthDetail>({
    queryKey: ["health", owner, repo],
    queryFn: async () => {
      const res = await fetch(`/api/health?owner=${owner}&repo=${repo}`)
      if (!res.ok) throw new Error("Failed to fetch repo health")
      return res.json()
    }
  })

  if (isLoading) return <div className="flex justify-center p-8"><Spinner /></div>
  if (error) return <div className="p-8 text-destructive">Error loading health data</div>
  if (!data || !data.latest) return <div className="p-8">No health data available for this repository.</div>

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <HealthScoreCard score={data.latest.score} trend={data.latest.trend} />

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Test Coverage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{data.latest.testCoverage}%</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Lint Errors</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amber-500">{data.latest.lintErrors}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Type Errors</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-destructive">{data.latest.typeErrors}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        <Card>
            <CardHeader>
                <CardTitle>Health History</CardTitle>
                <CardDescription>Score over the last 30 days</CardDescription>
            </CardHeader>
            <CardContent className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.history}>
                  <defs>
                    <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="date"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                    tickFormatter={(value) => dateFormatterShort.format(new Date(value))}
                  />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "0.5rem",
                    }}
                    labelStyle={{ color: "hsl(var(--popover-foreground))" }}
                    itemStyle={{ color: "hsl(var(--popover-foreground))" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="hsl(var(--primary))"
                    fillOpacity={1}
                    fill="url(#colorScore)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Recent Issues</CardTitle>
                <CardDescription>Detected degradation and suggestions</CardDescription>
            </CardHeader>
            <CardContent>
                {data.degradation?.issues && data.degradation.issues.length > 0 ? (
                    <div className="space-y-4">
                        {data.degradation.issues.map((issue, i) => (
                            <div key={i} className="flex items-start gap-3 p-3 rounded-lg border bg-muted/50">
                                {issue.severity === 'critical' ? (
                                    <ShieldAlert className="h-5 w-5 text-destructive mt-0.5" />
                                ) : issue.severity === 'warning' ? (
                                    <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5" />
                                ) : (
                                    <FileText className="h-5 w-5 text-blue-500 mt-0.5" />
                                )}
                                <div>
                                    <p className="text-sm font-medium">{issue.message}</p>
                                    {issue.suggestion && (
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Tip: {issue.suggestion}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center h-[200px] text-muted-foreground">
                        <CheckCircle2 className="h-12 w-12 mb-2 text-emerald-500 opacity-20" />
                        <p>No major issues detected</p>
                    </div>
                )}
            </CardContent>
        </Card>
      </div>
    </div>
  )
}

function CodebaseHealthContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [customMetrics, setCustomMetrics] = useState<CustomMetricDefinition[]>([])
  const [metricName, setMetricName] = useState("")
  const [metricKey, setMetricKey] = useState("")
  const [metricType, setMetricType] = useState("number")
  const [metricUnit, setMetricUnit] = useState("")
  const [metricAggregation, setMetricAggregation] = useState("latest")
  const [metricDescription, setMetricDescription] = useState("")
  const [keyTouched, setKeyTouched] = useState(false)

  const owner = searchParams.get("owner")
  const repo = searchParams.get("repo")

  const { data: overview, isLoading } = useQuery<HealthOverviewResponse>({
    queryKey: ["health-overview"],
    queryFn: async () => {
      const res = await fetch("/api/health")
      if (!res.ok) throw new Error("Failed to fetch health overview")
      return res.json()
    },
    enabled: !owner || !repo
  })

  const toMetricKey = (value: string) =>
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\./, "")
      .replace(/\.$/, "")

  const resetMetricForm = () => {
    setMetricName("")
    setMetricKey("")
    setMetricType("number")
    setMetricUnit("")
    setMetricAggregation("latest")
    setMetricDescription("")
    setKeyTouched(false)
  }

  const handleAddMetric = () => {
    if (!metricName.trim() || !metricKey.trim()) return
    const newMetric: CustomMetricDefinition = {
      id: typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `metric-${Date.now()}`,
      name: metricName.trim(),
      key: metricKey.trim(),
      type: metricType,
      unit: metricUnit.trim() || "unitless",
      aggregation: metricAggregation,
      description: metricDescription.trim(),
    }
    setCustomMetrics((prev) => [newMetric, ...prev])
    resetMetricForm()
  }

  if (owner && repo) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push("/health")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{owner}/{repo}</h1>
            <p className="text-muted-foreground">Health metrics and trends</p>
          </div>
        </div>
        <RepoDetail owner={owner} repo={repo} />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Codebase Health</h1>
        <p className="text-sm md:text-base text-muted-foreground mt-1">
            Overview of code quality and technical debt across your repositories
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Custom Metric Definitions</CardTitle>
          <CardDescription>
            Define bespoke signals to track in your CI payloads. These metrics will appear alongside
            built-in health signals once ingested.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-3 md:gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="metric-name">Metric name</Label>
              <Input
                id="metric-name"
                placeholder="Deployment lead time"
                value={metricName}
                onChange={(event) => {
                  const value = event.target.value
                  setMetricName(value)
                  if (!keyTouched) {
                    setMetricKey(toMetricKey(value))
                  }
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="metric-key">Metric key</Label>
              <Input
                id="metric-key"
                placeholder="deploy.lead_time"
                value={metricKey}
                onChange={(event) => {
                  setMetricKey(event.target.value)
                  setKeyTouched(true)
                }}
              />
              <p className="text-xs text-muted-foreground">
                Use dot-notation keys to map to values in your CI payload.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={metricType} onValueChange={setMetricType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="number">Number</SelectItem>
                  <SelectItem value="percentage">Percentage</SelectItem>
                  <SelectItem value="duration">Duration</SelectItem>
                  <SelectItem value="count">Count</SelectItem>
                  <SelectItem value="score">Score</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="metric-unit">Unit</Label>
              <Input
                id="metric-unit"
                placeholder="minutes, %, ms"
                value={metricUnit}
                onChange={(event) => setMetricUnit(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Aggregation</Label>
              <Select value={metricAggregation} onValueChange={setMetricAggregation}>
                <SelectTrigger>
                  <SelectValue placeholder="Select aggregation" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="latest">Latest</SelectItem>
                  <SelectItem value="average">Average</SelectItem>
                  <SelectItem value="p95">P95</SelectItem>
                  <SelectItem value="sum">Sum</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="metric-description">Description</Label>
              <Textarea
                id="metric-description"
                placeholder="Explain what this metric represents and how it is calculated."
                value={metricDescription}
                onChange={(event) => setMetricDescription(event.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={handleAddMetric} disabled={!metricName.trim() || !metricKey.trim()}>
              Add metric definition
            </Button>
            <Button variant="outline" onClick={resetMetricForm}>
              Reset
            </Button>
          </div>
          {customMetrics.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
              No custom metrics defined yet. Add your first metric to start tracking it in health
              payloads.
            </div>
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Metric</TableHead>
                    <TableHead>Key</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Aggregation</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customMetrics.map((metric) => (
                    <TableRow key={metric.id}>
                      <TableCell className="font-medium">{metric.name}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {metric.key}
                      </TableCell>
                      <TableCell>{metric.type}</TableCell>
                      <TableCell>{metric.aggregation}</TableCell>
                      <TableCell>{metric.unit}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {metric.description || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex justify-center p-12"><Spinner /></div>
      ) : !overview?.repos.length ? (
         <Card>
            <CardContent className="flex flex-col items-center justify-center p-12 text-center">
                <div className="bg-muted p-4 rounded-full mb-4">
                    <Activity className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-medium">No Health Data Available</h3>
                <p className="text-muted-foreground max-w-sm mt-2 mb-6">
                    Configure your CI pipeline to send health metrics to the API to see data here.
                </p>
                <div className="text-xs text-muted-foreground bg-muted p-4 rounded-md text-left font-mono">
                    POST /api/health
                    <br />
                    {"{"}
                    <br />
                    &nbsp;&nbsp;&quot;repoOwner&quot;: &quot;...&quot;,
                    <br />
                    &nbsp;&nbsp;&quot;repoName&quot;: &quot;...&quot;,
                    <br />
                    &nbsp;&nbsp;&quot;metrics&quot;: {"{ ... }"}
                    <br />
                    {"}"}
                </div>
            </CardContent>
         </Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Repository</TableHead>
                <TableHead>Health Score</TableHead>
                <TableHead>Last Measured</TableHead>
                <TableHead className="w-[100px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {overview.repos.map((r) => (
                <TableRow key={`${r.owner}/${r.name}`} className="cursor-pointer" onClick={() => router.push(`/health?owner=${r.owner}&repo=${r.name}`)}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                        <GitBranch className="h-4 w-4 text-muted-foreground" />
                        {r.owner}/{r.name}
                    </div>
                  </TableCell>
                  <TableCell>
                    {r.latestScore !== null ? (
                        <span className={`font-bold ${
                            r.latestScore >= 80 ? "text-emerald-500" :
                            r.latestScore >= 60 ? "text-amber-500" : "text-destructive"
                        }`}>
                            {r.latestScore}
                        </span>
                    ) : "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {dateFormatter.format(new Date(r.lastMeasured))}
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm">View</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}

export default function CodebaseHealthPage() {
    return (
        <Suspense fallback={<div className="flex justify-center p-12"><Spinner /></div>}>
            <CodebaseHealthContent />
        </Suspense>
    )
}
