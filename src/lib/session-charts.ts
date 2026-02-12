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
  let prsCreatedCount = 0;

  // Optimization: Reuse a single Date object for iteration to reduce allocations
  const iteratorDate = new Date(now);
  iteratorDate.setHours(0, 0, 0, 0);
  iteratorDate.setDate(iteratorDate.getDate() - 6);

  // Calculate the cutoff time for the 7-day window.
  // We use local time for the buckets, so we find the start of the 7th day ago.
  const minIsoString = iteratorDate.toISOString();

  // Pre-calculate UTC boundaries for each bucket to avoid Date parsing in the loop
  const bucketBoundaries: { start: string; key: number }[] = [];

  for (let i = 0; i < 7; i++) {
    const key = iteratorDate.getTime();
    const start = iteratorDate.toISOString();

    buckets.set(key, { sessions: 0, completed: 0, failed: 0 });
    last7Days.push(key);
    bucketBoundaries.push({ start, key });

    // Move to next day
    iteratorDate.setDate(iteratorDate.getDate() + 1);
  }

  // The end boundary for the last bucket (start of tomorrow)
  const maxIsoString = iteratorDate.toISOString();

  sessions.forEach((session) => {
    // Global stats
    statusCounts[session.state] = (statusCounts[session.state] || 0) + 1;

    if (session.outputs?.[0]?.pullRequest) {
      prsCreatedCount++;
    }

    // Optimization: Skip expensive Date parsing for sessions older than the window
    // Also skip sessions in the future (relative to the window end)
    if (session.createTime >= minIsoString && session.createTime < maxIsoString) {
      // Find the correct bucket using string comparison instead of Date parsing
      // Since buckets are sorted by time (oldest first), we iterate backwards
      // to find the first start time that is <= session.createTime
      for (let i = bucketBoundaries.length - 1; i >= 0; i--) {
        if (session.createTime >= bucketBoundaries[i].start) {
          const bucket = buckets.get(bucketBoundaries[i].key);
          if (bucket) {
            bucket.sessions++;
            if (session.state === "COMPLETED") bucket.completed++;
            if (session.state === "FAILED") bucket.failed++;
          }
          break; // Found the bucket, stop searching
        }
      }
    }
  });

  // Calculate summary stats after loop to avoid repetitive checks inside the loop
  const completedCount = statusCounts["COMPLETED"] || 0;
  const failedCount = statusCounts["FAILED"] || 0;
  let activeCount = 0;
  ACTIVE_STATES.forEach((state) => {
    activeCount += statusCounts[state] || 0;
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
