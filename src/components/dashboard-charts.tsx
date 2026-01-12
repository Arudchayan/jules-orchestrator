"use client";

import { useMemo, useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import type { Session } from "@/lib/jules-api";

// Dynamic import for Recharts to reduce initial bundle size (~500KB)
const AreaChart = dynamic(() => import("recharts").then(mod => ({ default: mod.AreaChart })), { ssr: false });
const Area = dynamic(() => import("recharts").then(mod => ({ default: mod.Area })), { ssr: false });
const XAxis = dynamic(() => import("recharts").then(mod => ({ default: mod.XAxis })), { ssr: false });
const YAxis = dynamic(() => import("recharts").then(mod => ({ default: mod.YAxis })), { ssr: false });
const Tooltip = dynamic(() => import("recharts").then(mod => ({ default: mod.Tooltip })), { ssr: false });
const ResponsiveContainer = dynamic(() => import("recharts").then(mod => ({ default: mod.ResponsiveContainer })), { ssr: false });
const PieChart = dynamic(() => import("recharts").then(mod => ({ default: mod.PieChart })), { ssr: false });
const Pie = dynamic(() => import("recharts").then(mod => ({ default: mod.Pie })), { ssr: false });
const Cell = dynamic(() => import("recharts").then(mod => ({ default: mod.Cell })), { ssr: false });

interface DashboardChartsProps {
    sessions: Session[];
}

const STATUS_COLORS = {
    COMPLETED: "#10b981",
    FAILED: "#ef4444",
    IN_PROGRESS: "#6366f1",
    PLANNING: "#8b5cf6",
    QUEUED: "#64748b",
    AWAITING_PLAN_APPROVAL: "#f59e0b",
    AWAITING_USER_FEEDBACK: "#f59e0b",
    PAUSED: "#94a3b8",
} as const;

export function SessionsOverTimeChart({ sessions }: DashboardChartsProps) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const chartData = useMemo(() => {
        // Prevent hydration mismatch by returning empty data on server/initial render
        // because 'new Date()' is different on server vs client.
        if (!mounted) return [];

        // Optimization: Single pass processing
        // Instead of filtering the session array 7 times (O(7n)),
        // we iterate once over sessions (O(n)) and bucket them.
        // This is significantly faster for large datasets.

        const now = new Date();
        const buckets = new Map<string, { sessions: number; completed: number; failed: number }>();
        const last7Days: string[] = [];

        // Initialize buckets for the last 7 days
        for (let i = 6; i >= 0; i--) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            // Use local date string for consistent key
            const key = date.toDateString();

            buckets.set(key, { sessions: 0, completed: 0, failed: 0 });
            last7Days.push(key);
        }

        // Single pass over sessions
        sessions.forEach(session => {
            const created = new Date(session.createTime);
            const key = created.toDateString();

            const bucket = buckets.get(key);
            if (bucket) {
                bucket.sessions++;
                if (session.state === "COMPLETED") bucket.completed++;
                if (session.state === "FAILED") bucket.failed++;
            }
        });

        // Convert back to array format required by Recharts
        return last7Days.map(key => {
            const bucket = buckets.get(key)!;
            const date = new Date(key);
            return {
                date: date.toLocaleDateString("en-US", { weekday: "short" }),
                ...bucket
            };
        });
    }, [sessions, mounted]);

    const hasData = chartData.some((d) => d.sessions > 0);

    // Initial server render will always show "No session data" because chartData is empty.
    // Client will re-render with data after mount.
    if (!hasData) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Sessions This Week</CardTitle>
                </CardHeader>
                <CardContent className="h-[200px] flex items-center justify-center">
                    <p className="text-white/50 text-sm">No session data for the last 7 days</p>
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
                        <AreaChart data={chartData}>
                            <defs>
                                <linearGradient id="colorSessions" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <XAxis
                                dataKey="date"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 12 }}
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 12 }}
                                allowDecimals={false}
                            />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: "rgba(15, 23, 42, 0.9)",
                                    border: "1px solid rgba(255,255,255,0.1)",
                                    borderRadius: "8px",
                                    boxShadow: "0 4px 6px rgba(0,0,0,0.3)",
                                }}
                                labelStyle={{ color: "white" }}
                                itemStyle={{ color: "rgba(255,255,255,0.8)" }}
                            />
                            <Area
                                type="monotone"
                                dataKey="sessions"
                                stroke="#6366f1"
                                strokeWidth={2}
                                fill="url(#colorSessions)"
                                name="Total"
                            />
                            <Area
                                type="monotone"
                                dataKey="completed"
                                stroke="#10b981"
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
}

export function SessionStatusChart({ sessions }: DashboardChartsProps) {
    const chartData = useMemo(() => {
        const statusCounts: Record<string, number> = {};

        sessions.forEach((session) => {
            statusCounts[session.state] = (statusCounts[session.state] || 0) + 1;
        });

        return Object.entries(statusCounts)
            .map(([status, count]) => ({
                name: formatStatus(status),
                value: count,
                color: STATUS_COLORS[status as keyof typeof STATUS_COLORS] || "#64748b",
            }))
            .sort((a, b) => b.value - a.value);
    }, [sessions]);

    if (chartData.length === 0) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Status Distribution</CardTitle>
                </CardHeader>
                <CardContent className="h-[200px] flex items-center justify-center">
                    <p className="text-white/50 text-sm">No sessions to display</p>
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
                                    data={chartData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={40}
                                    outerRadius={70}
                                    paddingAngle={2}
                                    dataKey="value"
                                >
                                    {chartData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: "rgba(15, 23, 42, 0.9)",
                                        border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "8px",
                                    }}
                                    labelStyle={{ color: "white" }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="w-1/2 space-y-2">
                        {chartData.slice(0, 5).map((item) => (
                            <div key={item.name} className="flex items-center gap-2">
                                <div
                                    className="h-3 w-3 rounded-full"
                                    style={{ backgroundColor: item.color }}
                                />
                                <span className="text-sm text-white/70 flex-1 truncate">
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
}

function formatStatus(status: string): string {
    const labels: Record<string, string> = {
        QUEUED: "Queued",
        PLANNING: "Planning",
        AWAITING_PLAN_APPROVAL: "Awaiting Approval",
        AWAITING_USER_FEEDBACK: "Needs Feedback",
        IN_PROGRESS: "In Progress",
        PAUSED: "Paused",
        COMPLETED: "Completed",
        FAILED: "Failed",
    };
    return labels[status] || status;
}
