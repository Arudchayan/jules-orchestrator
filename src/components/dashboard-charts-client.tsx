"use client";

import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DynamicAreaChart } from "@/components/charts/area-chart";
import { DynamicPieChart } from "@/components/charts/pie-chart";

export interface SessionsOverTimePoint {
    date: string;
    sessions: number;
    completed: number;
    failed: number;
}

interface SessionsOverTimeChartProps {
    data: SessionsOverTimePoint[];
    hasData: boolean;
    /** True while the shared Jules catalog query has not returned its first payload. */
    isCatalogLoading?: boolean;
}

// Optimization: Extract static gradient definitions to avoid re-creation on every render
const _ChartGradients = React.memo(function ChartGradients() {
    return (
        <defs>
            <linearGradient id="colorSessions" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
            </linearGradient>
        </defs>
    );
});

const WEEKLY_CHART_BAR_HEIGHTS_PCT = [38, 62, 44, 71, 52, 68, 49] as const

export const SessionsOverTimeChart = React.memo(function SessionsOverTimeChart({
    data,
    hasData,
    isCatalogLoading,
}: SessionsOverTimeChartProps) {
    if (isCatalogLoading) {
        return (
            <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-token-sm">
                <CardHeader>
                    <CardTitle className="text-lg tracking-tight">Sessions this week</CardTitle>
                    <CardDescription>New sessions created each day (last 7 local days).</CardDescription>
                </CardHeader>
                <CardContent className="min-w-0">
                    <div
                        className="flex h-[220px] flex-col justify-end gap-3 rounded-xl border border-dashed border-border/60 bg-muted/15 px-3 pb-3 pt-4"
                        aria-hidden
                    >
                        <div className="flex min-h-0 flex-1 items-end justify-between gap-1.5">
                            {WEEKLY_CHART_BAR_HEIGHTS_PCT.map((pct, i) => (
                                <Skeleton
                                    key={i}
                                    className="w-full max-w-[14%] flex-1 rounded-t-md opacity-80"
                                    style={{ height: `${pct}%` }}
                                />
                            ))}
                        </div>
                        <Skeleton className="mx-auto h-2 w-3/4 max-w-md rounded-full opacity-60" />
                    </div>
                </CardContent>
            </Card>
        )
    }

    if (!hasData) {
        return (
            <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-token-sm">
                <CardHeader>
                    <CardTitle className="text-lg tracking-tight">Sessions this week</CardTitle>
                    <CardDescription>New sessions created each day (last 7 local days).</CardDescription>
                </CardHeader>
                <CardContent className="flex h-[200px] min-w-0 items-center justify-center">
                    <p className="text-muted-foreground text-sm">No session data for the last 7 days</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-token-sm">
            <CardHeader>
                <CardTitle className="text-lg tracking-tight">Sessions this week</CardTitle>
                <CardDescription>New sessions created each day (last 7 local days).</CardDescription>
            </CardHeader>
            <CardContent className="min-w-0">
                <div className="h-[220px] min-h-0 min-w-0">
                    <DynamicAreaChart
                        data={data}
                        dataKey="sessions"
                        xAxisKey="date"
                        stroke="hsl(var(--primary))"
                        fill="hsl(var(--primary))"
                    />
                </div>
            </CardContent>
        </Card>
    );
});


interface SessionStatusData {
    name: string;
    value: number;
    color: string;
    status: string;
    [key: string]: string | number | undefined;
}

export const SessionStatusChart = React.memo(function SessionStatusChart({
    data,
    isCatalogLoading,
}: {
    data: SessionStatusData[]
    isCatalogLoading?: boolean
}) {
    if (isCatalogLoading) {
        return (
            <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-token-sm">
                <CardHeader>
                    <CardTitle className="text-lg tracking-tight">Status distribution</CardTitle>
                    <CardDescription>Status of sessions created in the last 7 local days.</CardDescription>
                </CardHeader>
                <CardContent className="min-w-0">
                    <div
                        className="flex h-[220px] min-h-0 min-w-0 items-center gap-4 rounded-xl border border-dashed border-border/60 bg-muted/15 p-4"
                        aria-hidden
                    >
                        <Skeleton className="h-36 w-36 shrink-0 rounded-full opacity-80" />
                        <div className="min-w-0 flex-1 space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="flex items-center gap-2">
                                    <Skeleton className="h-3 w-3 shrink-0 rounded-full" />
                                    <Skeleton className="h-3 flex-1 rounded-full opacity-70" />
                                    <Skeleton className="h-3 w-8 shrink-0 rounded-full opacity-60" />
                                </div>
                            ))}
                        </div>
                    </div>
                </CardContent>
            </Card>
        )
    }

    if (!data || data.length === 0) {
        return (
            <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-token-sm">
                <CardHeader>
                    <CardTitle className="text-lg tracking-tight">Status distribution</CardTitle>
                    <CardDescription>Status of sessions created in the last 7 local days.</CardDescription>
                </CardHeader>
                <CardContent className="flex h-[200px] min-w-0 items-center justify-center">
                    <p className="text-muted-foreground text-sm">No sessions to display</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-token-sm">
            <CardHeader>
                <CardTitle className="text-lg tracking-tight">Status distribution</CardTitle>
                <CardDescription>Status of sessions created in the last 7 local days.</CardDescription>
            </CardHeader>
            <CardContent className="min-w-0">
                <div className="flex h-[220px] min-h-0 min-w-0 items-center gap-4">
                    <div className="h-full min-w-0 w-1/2">
                        <DynamicPieChart
                            data={data}
                            dataKey="value"
                            nameKey="status"
                            colors={data.map(d => d.color)}
                        />
                    </div>
                    <div className="min-w-0 w-1/2 space-y-2 rounded-2xl border border-border/70 bg-muted/30 p-3">
                        {data.slice(0, 5).map((item) => (
                            <div key={item.status} className="flex items-center gap-2">
                                <div
                                    className="h-3 w-3 rounded-full"
                                    style={{ backgroundColor: item.color }}
                                />
                                <span className="text-sm text-muted-foreground flex-1 truncate">
                                    {item.name}
                                </span>
                                <span className="text-sm font-medium">{item.value}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
});
