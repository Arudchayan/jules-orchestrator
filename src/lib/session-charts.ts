import type { Session } from "@/lib/jules-api";
import { JULES_ACTIVE_SESSION_STATES } from "@/lib/constants";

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

export const ACTIVE_STATES = JULES_ACTIVE_SESSION_STATES;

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

/** Headline counts: every session in the loaded catalog (same rules as Sessions toolbar). */
export type JulesCatalogSummary = {
  activeCount: number;
  completedCount: number;
  failedCount: number;
  awaitingReviewCount: number;
  prsCreatedCount: number;
};

type SessionChartData = {
  overTime: SessionsOverTimePoint[];
  statusDistribution: SessionStatusPoint[];
  hasOverTimeData: boolean;
  summary: JulesCatalogSummary;
};

type MutableBucket = {
  start: string;
  dateLabel: string;
  sessions: number;
  completed: number;
  failed: number;
};

type MutableCatalogSummary = {
  activeCount: number;
  completedCount: number;
  failedCount: number;
  awaitingReviewCount: number;
  prsCreatedCount: number;
};

function sessionHasPullRequest(session: Session): boolean {
  return Boolean(session.outputs?.[0]?.pullRequest);
}

/** Shared rules for Overview metric cards and Sessions toolbar (full loaded list, not chart window). */
function bumpCatalogSummary(session: Session, into: MutableCatalogSummary) {
  if (ACTIVE_STATES.has(session.state)) into.activeCount++;
  if (session.state === "AWAITING_PLAN_APPROVAL" || session.state === "AWAITING_USER_FEEDBACK") {
    into.awaitingReviewCount++;
  }
  if (session.state === "COMPLETED") into.completedCount++;
  if (session.state === "FAILED") into.failedCount++;
  if (sessionHasPullRequest(session)) into.prsCreatedCount++;
}

/**
 * Headline session counts for a loaded Jules session list.
 * Uses the same rules as {@link buildSessionChartData} summary (single source of truth via shared bumpers).
 */
export function summarizeJulesSessionsForCatalog(sessions: Session[]): JulesCatalogSummary {
  const summary: MutableCatalogSummary = {
    activeCount: 0,
    completedCount: 0,
    failedCount: 0,
    awaitingReviewCount: 0,
    prsCreatedCount: 0,
  };
  for (const session of sessions) {
    bumpCatalogSummary(session, summary);
  }
  return summary;
}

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
  const windowStatusCounts: Record<string, number> = {};

  const summary: MutableCatalogSummary = {
    activeCount: 0,
    completedCount: 0,
    failedCount: 0,
    awaitingReviewCount: 0,
    prsCreatedCount: 0,
  };

  for (const session of sessions) {
    bumpCatalogSummary(session, summary);

    const inWindow =
      session.createTime >= windowStartIso && session.createTime < windowEndExclusiveIso;
    if (!inWindow) continue;

    windowStatusCounts[session.state] = (windowStatusCounts[session.state] || 0) + 1;

    for (let i = 6; i >= 0; i--) {
      if (session.createTime >= buckets[i].start) {
        buckets[i].sessions++;
        if (session.state === "COMPLETED") buckets[i].completed++;
        if (session.state === "FAILED") buckets[i].failed++;
        break;
      }
    }
  }

  const overTime = buckets.map((bucket) => ({
    date: bucket.dateLabel,
    sessions: bucket.sessions,
    completed: bucket.completed,
    failed: bucket.failed,
  }));

  const statusDistribution = Object.entries(windowStatusCounts)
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
    summary,
  };
}
