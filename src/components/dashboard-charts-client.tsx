"use client";

import React from "react";
import dynamic from "next/dynamic";

const AreaChart = dynamic(() => import("recharts").then(mod => ({ default: mod.AreaChart })), { ssr: false })
const Area = dynamic(() => import("recharts").then(mod => ({ default: mod.Area })), { ssr: false })
const XAxis = dynamic(() => import("recharts").then(mod => ({ default: mod.XAxis })), { ssr: false })
const YAxis = dynamic(() => import("recharts").then(mod => ({ default: mod.YAxis })), { ssr: false })
const Tooltip = dynamic(() => import("recharts").then(mod => ({ default: mod.Tooltip })), { ssr: false })
const ResponsiveContainer = dynamic(() => import("recharts").then(mod => ({ default: mod.ResponsiveContainer })), { ssr: false })
const PieChart = dynamic(() => import("recharts").then(mod => ({ default: mod.PieChart })), { ssr: false })
const Pie = dynamic(() => import("recharts").then(mod => ({ default: mod.Pie })), { ssr: false })
const Cell = dynamic(() => import("recharts").then(mod => ({ default: mod.Cell })), { ssr: false })
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
const ChartGradients = React.memo(function ChartGradients() {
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
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Sessions This Week</CardTitle>
                </CardHeader>
                <CardContent className="h-[200px] flex items-center justify-center">
                    <p className="text-muted-foreground text-sm">No session data for the last 7 days</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-base">Sessions This Week</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data}>
                            <ChartGradients />
                            <XAxis
                                dataKey="date"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                                allowDecimals={false}
                            />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: "hsl(var(--popover))",
                                    border: "1px solid hsl(var(--border))",
                                    borderRadius: "8px",
                                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                                }}
                                labelStyle={{ color: "hsl(var(--popover-foreground))" }}
                                itemStyle={{ color: "hsl(var(--popover-foreground))" }}
                            />
                            <Area
                                type="monotone"
                                dataKey="sessions"
                                stroke="hsl(var(--primary))"
                                strokeWidth={2}
                                fill="url(#colorSessions)"
                                name="Total"
                            />
                            <Area
                                type="monotone"
                                dataKey="completed"
                                stroke="hsl(var(--chart-2))"
                                strokeWidth={2}
                                fill="url(#colorCompleted)"
                                name="Completed"
                            />
                        </AreaChart>
                    </ResponsiveContainer>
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
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Status Distribution</CardTitle>
                </CardHeader>
                <CardContent className="h-[200px] flex items-center justify-center">
                    <p className="text-muted-foreground text-sm">No sessions to display</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-base">Status Distribution</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="h-[200px] flex items-center">
                    <div className="w-1/2 h-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={data}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={40}
                                    outerRadius={70}
                                    paddingAngle={2}
                                    dataKey="value"
                                >
                                    {data.map((entry) => (
                                        <Cell key={entry.status} fill={entry.color} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: "hsl(var(--popover))",
                                        border: "1px solid hsl(var(--border))",
                                        borderRadius: "8px",
                                    }}
                                    labelStyle={{ color: "hsl(var(--popover-foreground))" }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="w-1/2 space-y-2">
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
