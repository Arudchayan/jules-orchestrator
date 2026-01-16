import type { Session } from "@/lib/jules-api";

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

const STATUS_LABELS: Record<string, string> = {
  QUEUED: "Queued",
  PLANNING: "Planning",
  AWAITING_PLAN_APPROVAL: "Awaiting Approval",
  AWAITING_USER_FEEDBACK: "Needs Feedback",
  IN_PROGRESS: "In Progress",
  PAUSED: "Paused",
  COMPLETED: "Completed",
  FAILED: "Failed",
};

export type SessionsOverTimePoint = {
  date: string;
  sessions: number;
  completed: number;
  failed: number;
};

export type SessionStatusPoint = {
  status: string;
  name: string;
  value: number;
  color: string;
};

export type SessionChartData = {
  overTime: SessionsOverTimePoint[];
  statusDistribution: SessionStatusPoint[];
  hasOverTimeData: boolean;
};

export function buildSessionChartData(
  sessions: Session[],
  now: Date = new Date()
): SessionChartData {
  const buckets = new Map<string, { sessions: number; completed: number; failed: number }>();
  const last7Days: string[] = [];
  const statusCounts: Record<string, number> = {};

  for (let i = 6; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const key = date.toDateString();
    buckets.set(key, { sessions: 0, completed: 0, failed: 0 });
    last7Days.push(key);
  }

  // Calculate the cutoff time for the 7-day window.
  // We use local time for the buckets (toDateString), so we find the start of the 7th day ago.
  const oldestDate = new Date(now);
  oldestDate.setDate(oldestDate.getDate() - 6);
  oldestDate.setHours(0, 0, 0, 0);
  const minIsoString = oldestDate.toISOString();

  sessions.forEach((session) => {
    statusCounts[session.state] = (statusCounts[session.state] || 0) + 1;

    // Optimization: Skip expensive Date parsing for sessions older than the window
    if (session.createTime >= minIsoString) {
      const created = new Date(session.createTime);
      const key = created.toDateString();
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.sessions++;
        if (session.state === "COMPLETED") bucket.completed++;
        if (session.state === "FAILED") bucket.failed++;
      }
    }
  });

  const overTime = last7Days.map((key) => {
    const bucket = buckets.get(key)!;
    const date = new Date(key);
    return {
      date: date.toLocaleDateString("en-US", { weekday: "short" }),
      ...bucket,
    };
  });

  const statusDistribution = Object.entries(statusCounts)
    .map(([status, count]) => ({
      status,
      name: STATUS_LABELS[status] || status,
      value: count,
      color: STATUS_COLORS[status as keyof typeof STATUS_COLORS] || "#64748b",
    }))
    .sort((a, b) => b.value - a.value);

  const hasOverTimeData = overTime.some((point) => point.sessions > 0);

  return { overTime, statusDistribution, hasOverTimeData };
}
