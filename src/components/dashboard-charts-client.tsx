"use client";

import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

export const SessionsOverTimeChart = React.memo(function SessionsOverTimeChart({ data, hasData }: SessionsOverTimeChartProps) {
    if (!hasData) {
        return (
            <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-sm shadow-black/5">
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
        <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-sm shadow-black/5">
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

export const SessionStatusChart = React.memo(function SessionStatusChart({ data }: { data: SessionStatusData[] }) {
    if (!data || data.length === 0) {
        return (
            <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-sm shadow-black/5">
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
        <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-sm shadow-black/5">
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
