"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Zap,
  CheckCircle2,
  XCircle,
  GitPullRequest,
  Clock,
  DollarSign,
  Webhook,
  GitBranch,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, Spinner, Button } from "@/components/ui";

// Dynamic import for Recharts to reduce initial bundle size (~500KB)
const AreaChart = dynamic(() => import("recharts").then(mod => ({ default: mod.AreaChart })), { ssr: false });
const Area = dynamic(() => import("recharts").then(mod => ({ default: mod.Area })), { ssr: false });
const XAxis = dynamic(() => import("recharts").then(mod => ({ default: mod.XAxis })), { ssr: false });
const YAxis = dynamic(() => import("recharts").then(mod => ({ default: mod.YAxis })), { ssr: false });
const CartesianGrid = dynamic(() => import("recharts").then(mod => ({ default: mod.CartesianGrid })), { ssr: false });
const Tooltip = dynamic(() => import("recharts").then(mod => ({ default: mod.Tooltip })), { ssr: false });
const ResponsiveContainer = dynamic(() => import("recharts").then(mod => ({ default: mod.ResponsiveContainer })), { ssr: false });
const PieChart = dynamic(() => import("recharts").then(mod => ({ default: mod.PieChart })), { ssr: false });
const Pie = dynamic(() => import("recharts").then(mod => ({ default: mod.Pie })), { ssr: false });
const Cell = dynamic(() => import("recharts").then(mod => ({ default: mod.Cell })), { ssr: false });
const BarChart = dynamic(() => import("recharts").then(mod => ({ default: mod.BarChart })), { ssr: false });
const Bar = dynamic(() => import("recharts").then(mod => ({ default: mod.Bar })), { ssr: false });
const Legend = dynamic(() => import("recharts").then(mod => ({ default: mod.Legend })), { ssr: false });


interface AnalyticsData {
  period: {
    days: number;
    startDate: string;
    endDate: string;
  };
  sessions: {
    total: number;
    active: number;
    completed: number;
    failed: number;
    successRate: number;
    avgDurationSeconds: number;
    prsCreated: number;
  };
  usage: {
    totalTokens: number;
    estimatedCost: number;
  };
  byTrigger: Record<string, number>;
  dailyBreakdown: Array<{
    date: string;
    created: number;
    completed: number;
    failed: number;
    prs: number;
  }>;
  integrationEvents: Record<string, number>;
  workflows: {
    total: number;
    completed: number;
    failed: number;
    running: number;
  };
}

function MetricCard({
  title,
  value,
  change,
  icon: Icon,
  color,
}: {
  title: string;
  value: string | number;
  change?: { value: number; label: string };
  icon: React.ElementType;
  color: string;
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-white/60">{title}</p>
            <p className="text-3xl font-bold mt-1">{value}</p>
            {change && (
              <p
                className={`text-xs mt-1 flex items-center gap-1 ${change.value >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
              >
                {change.value >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {change.value >= 0 ? "+" : ""}
                {change.value}% {change.label}
              </p>
            )}
          </div>
          <div
            className={`h-14 w-14 rounded-2xl bg-gradient-to-br ${color} shadow-lg flex items-center justify-center`}
          >
            <Icon className="h-7 w-7 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

export default function AnalyticsPage() {
  const { data, isLoading, refetch } = useQuery<AnalyticsData>({
    queryKey: ["analytics"],
    queryFn: async () => {
      const response = await fetch("/api/analytics?days=30");
      if (!response.ok) throw new Error("Failed to fetch analytics");
      return response.json();
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-12">
        <p className="text-white/50">Failed to load analytics</p>
      </div>
    );
  }

  const triggerData = Object.entries(data.byTrigger).map(([name, value]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    value,
  }));

  const eventData = Object.entries(data.integrationEvents)
    .map(([name, value]) => ({
      name: name.replace(/\./g, " ").replace(/_/g, " "),
      value,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Analytics</h1>
          <p className="text-white/50 mt-1">
            Session metrics and insights for the last {data.period.days} days
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="Total Sessions"
          value={data.sessions.total}
          icon={Zap}
          color="from-indigo-500 to-purple-600 shadow-indigo-500/25"
        />
        <MetricCard
          title="Success Rate"
          value={`${data.sessions.successRate}%`}
          icon={CheckCircle2}
          color="from-emerald-500 to-teal-600 shadow-emerald-500/25"
        />
        <MetricCard
          title="PRs Created"
          value={data.sessions.prsCreated}
          icon={GitPullRequest}
          color="from-amber-500 to-orange-600 shadow-amber-500/25"
        />
        <MetricCard
          title="Avg Duration"
          value={formatDuration(data.sessions.avgDurationSeconds)}
          icon={Clock}
          color="from-blue-500 to-cyan-600 shadow-blue-500/25"
        />
      </div>

      {/* Session Status & Usage */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <MetricCard
          title="Completed"
          value={data.sessions.completed}
          icon={CheckCircle2}
          color="from-emerald-500 to-green-600 shadow-emerald-500/25"
        />
        <MetricCard
          title="Failed"
          value={data.sessions.failed}
          icon={XCircle}
          color="from-rose-500 to-red-600 shadow-rose-500/25"
        />
        <MetricCard
          title="Est. Cost"
          value={`$${data.usage.estimatedCost.toFixed(2)}`}
          icon={DollarSign}
          color="from-violet-500 to-purple-600 shadow-violet-500/25"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sessions Over Time */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-indigo-400" />
              Sessions Over Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.dailyBreakdown}>
                  <defs>
                    <linearGradient id="colorCreated" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis
                    dataKey="date"
                    stroke="#9ca3af"
                    fontSize={12}
                    tickFormatter={(value) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  />
                  <YAxis stroke="#9ca3af" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1f2937",
                      border: "1px solid #374151",
                      borderRadius: "0.5rem",
                    }}
                  />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="created"
                    stroke="#6366f1"
                    fillOpacity={1}
                    fill="url(#colorCreated)"
                    name="Created"
                  />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    stroke="#10b981"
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
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Webhook className="h-5 w-5 text-amber-400" />
              Sessions by Trigger
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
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
                      backgroundColor: "#1f2937",
                      border: "1px solid #374151",
                      borderRadius: "0.5rem",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Integration Events */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-purple-400" />
              Integration Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eventData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis type="number" stroke="#9ca3af" fontSize={12} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="#9ca3af"
                    fontSize={11}
                    width={120}
                    tickFormatter={(value) => value.length > 15 ? value.slice(0, 15) + "..." : value}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1f2937",
                      border: "1px solid #374151",
                      borderRadius: "0.5rem",
                    }}
                  />
                  <Bar dataKey="value" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Workflow Stats */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-emerald-400" />
              Workflow Runs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                <p className="text-sm text-white/60">Total Runs</p>
                <p className="text-2xl font-bold mt-1">{data.workflows.total}</p>
              </div>
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                <p className="text-sm text-emerald-300">Completed</p>
                <p className="text-2xl font-bold mt-1 text-emerald-400">
                  {data.workflows.completed}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30">
                <p className="text-sm text-rose-300">Failed</p>
                <p className="text-2xl font-bold mt-1 text-rose-400">{data.workflows.failed}</p>
              </div>
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <p className="text-sm text-amber-300">Running</p>
                <p className="text-2xl font-bold mt-1 text-amber-400">{data.workflows.running}</p>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between text-sm">
                <span className="text-white/60">Success Rate</span>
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
              <div className="mt-2 h-2 rounded-full bg-white/10 overflow-hidden">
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
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div>
              <p className="text-sm text-white/60">Total Tokens Used</p>
              <p className="text-2xl font-bold mt-1">
                {data.usage.totalTokens.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-sm text-white/60">Estimated Cost</p>
              <p className="text-2xl font-bold mt-1">${data.usage.estimatedCost.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-sm text-white/60">Avg Tokens per Session</p>
              <p className="text-2xl font-bold mt-1">
                {data.sessions.total > 0
                  ? Math.round(data.usage.totalTokens / data.sessions.total).toLocaleString()
                  : 0}
              </p>
            </div>
            <div>
              <p className="text-sm text-white/60">Cost per Session</p>
              <p className="text-2xl font-bold mt-1">
                ${data.sessions.total > 0 ? (data.usage.estimatedCost / data.sessions.total).toFixed(3) : "0.00"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
