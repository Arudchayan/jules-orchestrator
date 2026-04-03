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

type SessionStatusPoint = {
  status: string;
  name: string;
  value: number;
  color: string;
};

type SessionChartData = {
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

type MutableBucket = {
  start: string;
  dateLabel: string;
  sessions: number;
  completed: number;
  failed: number;
};

/**
 * Seven local-calendar days: from six days before "today" at local midnight through
 * "today" (inclusive), aligned with bucket boundaries used for the area chart.
 */
export function getSessionChartWindowBounds(now: Date = new Date()): {
  windowStartIso: string;
  windowEndExclusiveIso: string;
  bucketsTemplate: readonly MutableBucket[];
} {
  const iteratorDate = new Date(now);
  iteratorDate.setHours(0, 0, 0, 0);
  iteratorDate.setDate(iteratorDate.getDate() - 6);

  const windowStartIso = iteratorDate.toISOString();
  const bucketsTemplate: MutableBucket[] = [];

  for (let i = 0; i < 7; i++) {
    bucketsTemplate.push({
      start: iteratorDate.toISOString(),
      dateLabel: dateFormatter.format(iteratorDate.getTime()),
      sessions: 0,
      completed: 0,
      failed: 0,
    });
    iteratorDate.setDate(iteratorDate.getDate() + 1);
  }

  const windowEndExclusiveIso = iteratorDate.toISOString();

  return { windowStartIso, windowEndExclusiveIso, bucketsTemplate };
}

export function buildSessionChartData(
  sessions: Session[],
  now: Date = new Date()
): SessionChartData {
  const { windowStartIso, windowEndExclusiveIso, bucketsTemplate } =
    getSessionChartWindowBounds(now);

  const buckets = bucketsTemplate.map((b) => ({ ...b }));
  const statusCounts: Record<string, number> = {};
  let prsCreatedCount = 0;

  const windowSessions = sessions.filter(
    (s) => s.createTime >= windowStartIso && s.createTime < windowEndExclusiveIso
  );

  windowSessions.forEach((session) => {
    statusCounts[session.state] = (statusCounts[session.state] || 0) + 1;

    if (session.outputs?.[0]?.pullRequest) {
      prsCreatedCount++;
    }

    for (let i = 6; i >= 0; i--) {
      if (session.createTime >= buckets[i].start) {
        buckets[i].sessions++;
        if (session.state === "COMPLETED") buckets[i].completed++;
        if (session.state === "FAILED") buckets[i].failed++;
        break;
      }
    }
  });

  // Calculate summary stats after loop
  const completedCount = statusCounts["COMPLETED"] || 0;
  const failedCount = statusCounts["FAILED"] || 0;
  let activeCount = 0;
  ACTIVE_STATES.forEach((state) => {
    activeCount += statusCounts[state] || 0;
  });

  // Optimization: Direct mapping from pre-filled buckets array
  const overTime = buckets.map(bucket => ({
    date: bucket.dateLabel,
    sessions: bucket.sessions,
    completed: bucket.completed,
    failed: bucket.failed
  }));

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
