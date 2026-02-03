import type { Session } from "@/lib/jules-api";

// Optimization: Shared formatter instance to avoid reallocation in render loops
const dateFormatter = new Intl.DateTimeFormat("en-US", { weekday: "short" });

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

export const ACTIVE_STATES = new Set([
  "QUEUED",
  "PLANNING",
  "IN_PROGRESS",
  "AWAITING_PLAN_APPROVAL",
  "AWAITING_USER_FEEDBACK",
]);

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
  summary: {
    activeCount: number;
    completedCount: number;
    failedCount: number;
    prsCreatedCount: number;
  };
};

export function buildSessionChartData(
  sessions: Session[],
  now: Date = new Date()
): SessionChartData {
  // Use number (timestamp) keys instead of strings to avoid allocation and improve lookup speed
  const buckets = new Map<number, { sessions: number; completed: number; failed: number }>();
  const last7Days: number[] = [];
  const statusCounts: Record<string, number> = {};

  // Summary stats
  let activeCount = 0;
  let completedCount = 0;
  let failedCount = 0;
  let prsCreatedCount = 0;

  // Optimization: Reuse a single Date object for iteration to reduce allocations
  const iteratorDate = new Date(now);
  iteratorDate.setHours(0, 0, 0, 0);
  iteratorDate.setDate(iteratorDate.getDate() - 6);

  // Calculate the cutoff time for the 7-day window.
  // We use local time for the buckets, so we find the start of the 7th day ago.
  const minIsoString = iteratorDate.toISOString();

  for (let i = 0; i < 7; i++) {
    const key = iteratorDate.getTime();
    buckets.set(key, { sessions: 0, completed: 0, failed: 0 });
    last7Days.push(key);

    // Move to next day
    iteratorDate.setDate(iteratorDate.getDate() + 1);
  }

  sessions.forEach((session) => {
    // Global stats
    statusCounts[session.state] = (statusCounts[session.state] || 0) + 1;

    if (ACTIVE_STATES.has(session.state)) {
      activeCount++;
    }
    if (session.state === "COMPLETED") {
      completedCount++;
    }
    if (session.state === "FAILED") {
      failedCount++;
    }
    if (session.outputs?.[0]?.pullRequest) {
      prsCreatedCount++;
    }

    // Optimization: Skip expensive Date parsing for sessions older than the window
    if (session.createTime >= minIsoString) {
      const created = new Date(session.createTime);
      // setHours(0,0,0,0) returns the timestamp number, avoiding string allocation
      const key = created.setHours(0, 0, 0, 0);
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
    return {
      // Optimization: Use shared Intl.DateTimeFormat instead of toLocaleDateString
      date: dateFormatter.format(key),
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

  return {
    overTime,
    statusDistribution,
    hasOverTimeData,
    summary: {
      activeCount,
      completedCount,
      failedCount,
      prsCreatedCount,
    },
  };
}
