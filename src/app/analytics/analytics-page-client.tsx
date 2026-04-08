"use client";

import type { ElementType } from "react";
import { useQuery } from "@tanstack/react-query";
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
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import { DynamicAreaChart } from "@/components/charts/area-chart";
import { DynamicPieChart } from "@/components/charts/pie-chart";
import { DynamicBarChart } from "@/components/charts/bar-chart";
import type { AnalyticsOverviewPayload } from "@/lib/get-analytics-overview";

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
  icon: ElementType;
  color: string;
}) {
  return (
    <Card>
      <CardContent className="p-3 md:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground md:text-sm">{title}</p>
            <p className="mt-0.5 text-xl font-bold md:mt-1 md:text-3xl">{value}</p>
            {change && (
              <p
                className={`mt-0.5 flex items-center gap-1 text-[10px] md:mt-1 md:text-xs ${
                  change.value >= 0 ? "text-primary" : "text-destructive"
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
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br md:h-14 md:w-14 md:rounded-2xl ${color}`}
          >
            <Icon className="h-5 w-5 text-foreground md:h-7 md:w-7" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(var(--primary))",
];

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

const numberFormatter = new Intl.NumberFormat();

function AnalyticsSkeleton() {
  return (
    <div className="flex flex-col gap-6 p-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="h-9 w-28 self-start sm:self-auto" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:gap-6 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:gap-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-3 md:gap-6 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[280px] rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export function AnalyticsPageClient({ initialData }: { initialData: AnalyticsOverviewPayload | null }) {
  const { data, isPending, isError, error, refetch, isFetching } = useQuery<AnalyticsOverviewPayload>({
    queryKey: ["analytics"],
    queryFn: async () => {
      const response = await fetch("/api/analytics?days=30");
      if (!response.ok) throw new Error("Failed to fetch analytics");
      return response.json();
    },
    initialData: initialData ?? undefined,
    refetchIntervalInBackground: false,
  });

  if (isPending && !data) {
    return <AnalyticsSkeleton />;
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col gap-4 p-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Analytics</h1>
            <p className="mt-1 text-sm text-muted-foreground">Last 30 days</p>
          </div>
        </div>
        <Card className="border-destructive/50 bg-destructive/10" role="alert">
          <CardContent className="space-y-3 p-4">
            <p className="text-sm font-medium text-destructive">Failed to load analytics</p>
            <p className="text-sm text-muted-foreground">
              {error instanceof Error ? error.message : "Unknown error"}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
              Retry
            </Button>
          </CardContent>
        </Card>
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
    <div className="flex flex-col gap-6 p-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">Last {data.period.days} days</p>
        </div>
        <Button
          variant="outline"
          onClick={() => refetch()}
          size="sm"
          className="self-start sm:self-auto"
          disabled={isFetching}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-2 md:gap-6 lg:grid-cols-4">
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:gap-6">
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

      <div className="grid min-w-0 grid-cols-1 gap-3 md:gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="flex items-center gap-2 text-sm md:text-base">
              <BarChart3 className="h-4 w-4 text-primary md:h-5 md:w-5" />
              Sessions Over Time
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="h-[220px] min-h-0 min-w-0 md:h-[300px]">
              <DynamicAreaChart
                data={data.dailyBreakdown}
                dataKey="created"
                xAxisKey="date"
                stroke="hsl(var(--primary))"
                fill="hsl(var(--primary))"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="flex items-center gap-2 text-sm md:text-base">
              <Webhook className="h-4 w-4 text-accent md:h-5 md:w-5" />
              Sessions by Trigger
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="h-[220px] min-h-0 min-w-0 md:h-[300px]">
              <DynamicPieChart
                data={triggerData}
                dataKey="value"
                nameKey="name"
                colors={COLORS}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="flex items-center gap-2 text-sm md:text-base">
              <GitBranch className="h-4 w-4 text-primary md:h-5 md:w-5" />
              Integration Events
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="h-[220px] min-h-0 min-w-0 md:h-[300px]">
              <DynamicBarChart
                data={eventData}
                dataKey="value"
                xAxisKey="name"
                fill="hsl(var(--chart-4))"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="flex items-center gap-2 text-sm md:text-base">
              <GitBranch className="h-4 w-4 text-primary md:h-5 md:w-5" />
              Workflow Runs
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">Total Runs</p>
                <p className="mt-1 text-2xl font-bold">{data.workflows.total}</p>
              </div>
              <div className="rounded-xl border border-primary/30 bg-primary/10 p-4">
                <p className="text-sm text-primary dark:text-primary">Completed</p>
                <p className="mt-1 text-2xl font-bold text-primary">{data.workflows.completed}</p>
              </div>
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4">
                <p className="text-sm text-destructive">Failed</p>
                <p className="mt-1 text-2xl font-bold text-destructive">{data.workflows.failed}</p>
              </div>
              <div className="rounded-xl border border-accent/30 bg-accent/10 p-4">
                <p className="text-sm text-accent dark:text-accent">Running</p>
                <p className="mt-1 text-2xl font-bold text-accent">{data.workflows.running}</p>
              </div>
            </div>
            <div className="mt-4 border-t pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Success Rate</span>
                <span className="font-medium">
                  {data.workflows.total > 0
                    ? Math.round(
                        (data.workflows.completed /
                          (data.workflows.completed + data.workflows.failed)) *
                          100,
                      )
                    : 0}
                  %
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-500"
                  style={{
                    width: `${
                      data.workflows.total > 0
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

      <Card>
        <CardHeader>
          <CardTitle>Usage Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-2 md:gap-6 lg:grid-cols-5">
            <div>
              <p className="text-sm text-muted-foreground">Total Tokens Used</p>
              <p className="mt-1 text-2xl font-bold">
                {numberFormatter.format(data.usage.totalTokens)}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Estimated Cost</p>
              <p className="mt-1 text-2xl font-bold">${data.usage.estimatedCost.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Avg Tokens per Session</p>
              <p className="mt-1 text-2xl font-bold">
                {data.sessions.total > 0
                  ? numberFormatter.format(Math.round(data.usage.totalTokens / data.sessions.total))
                  : 0}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Cost per Session</p>
              <p className="mt-1 text-2xl font-bold">
                $
                {data.sessions.total > 0
                  ? (data.usage.estimatedCost / data.sessions.total).toFixed(3)
                  : "0.00"}
              </p>
            </div>
            <div
              className={`rounded-xl border p-4 ${
                data.usage.spikeDays > 0
                  ? "border-accent/30 bg-accent/10"
                  : "border-border bg-muted/50"
              }`}
            >
              <p className="text-sm text-muted-foreground">Usage Spikes</p>
              <p className="mt-1 text-2xl font-bold">{data.usage.spikeDays}</p>
              <p className="mt-1 text-xs text-muted-foreground">Days above threshold</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-accent" />
            Cost Insights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-6 lg:grid-cols-3">
            <div className="rounded-xl border p-4">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Zap className="h-5 w-5" />
                </div>
                <p className="font-semibold">Model swaps</p>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Route low-complexity sessions to smaller models to reduce spend without impacting
                throughput.
              </p>
              <div className="mt-3 text-xs text-muted-foreground">
                Suggested: fallback to GPT-4.1 mini for{" "}
                <span className="font-medium">routine PRs</span>.
              </div>
            </div>
            <div className="rounded-xl border p-4">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-primary">
                  <Layers className="h-5 w-5" />
                </div>
                <p className="font-semibold">Caching</p>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Cache diff summaries and dependency scans to avoid reprocessing in repeat runs.
              </p>
              <div className="mt-3 text-xs text-muted-foreground">
                Suggested: cache <span className="font-medium">repo context for 24h</span>.
              </div>
            </div>
            <div className="rounded-xl border p-4">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-primary">
                  <GitPullRequest className="h-5 w-5" />
                </div>
                <p className="font-semibold">Batching</p>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Group smaller changes into a single analysis pass to amortize context tokens.
              </p>
              <div className="mt-3 text-xs text-muted-foreground">
                Suggested: batch <span className="font-medium">lint + tests</span> in one run.
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
