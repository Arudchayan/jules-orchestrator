import type { Session } from "@/lib/jules-api"

export type SessionFilterValue =
  | "all"
  | "needs_feedback"
  | "running"
  | "failed"
  | "completed"

export type SessionActionKind =
  | "none"
  | "reply"
  | "approve"
  | "recover"
  | "review"
  | "monitor"

type SessionPresentation = {
  label: string
  filter: SessionFilterValue
  priority: number
  actionKind: SessionActionKind
  actionLabel: string
  description: string
}

const PRESENTATION_BY_STATE: Record<string, SessionPresentation> = {
  AWAITING_USER_FEEDBACK: {
    label: "Needs Feedback",
    filter: "needs_feedback",
    priority: 0,
    actionKind: "reply",
    actionLabel: "Reply to continue",
    description: "Jules is waiting for your response.",
  },
  AWAITING_PLAN_APPROVAL: {
    label: "Needs Approval",
    filter: "needs_feedback",
    priority: 1,
    actionKind: "approve",
    actionLabel: "Approve or request changes",
    description: "Review the proposed plan before Jules continues.",
  },
  FAILED: {
    label: "Failed",
    filter: "failed",
    priority: 2,
    actionKind: "recover",
    actionLabel: "Review failure",
    description: "Jules could not complete the task.",
  },
  IN_PROGRESS: {
    label: "Running",
    filter: "running",
    priority: 3,
    actionKind: "monitor",
    actionLabel: "Monitor progress",
    description: "Jules is actively working.",
  },
  PLANNING: {
    label: "Planning",
    filter: "running",
    priority: 4,
    actionKind: "monitor",
    actionLabel: "Monitor plan",
    description: "Jules is preparing a plan.",
  },
  QUEUED: {
    label: "Queued",
    filter: "running",
    priority: 5,
    actionKind: "monitor",
    actionLabel: "Monitor queue",
    description: "This session is waiting to start.",
  },
  PAUSED: {
    label: "Paused",
    filter: "running",
    priority: 6,
    actionKind: "monitor",
    actionLabel: "Resume when ready",
    description: "This session is paused.",
  },
  COMPLETED: {
    label: "Completed",
    filter: "completed",
    priority: 7,
    actionKind: "review",
    actionLabel: "Review output",
    description: "Jules finished this task.",
  },
}

const DEFAULT_PRESENTATION: SessionPresentation = {
  label: "Unknown",
  filter: "all",
  priority: 8,
  actionKind: "none",
  actionLabel: "Review session",
  description: "Review the latest session activity.",
}

export const SESSION_FILTER_OPTIONS: { value: SessionFilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "needs_feedback", label: "Needs feedback" },
  { value: "running", label: "Running" },
  { value: "failed", label: "Failed" },
  { value: "completed", label: "Completed" },
]

export function getSessionPresentation(state: string): SessionPresentation {
  return PRESENTATION_BY_STATE[state] ?? { ...DEFAULT_PRESENTATION, label: state }
}

export function matchesSessionFilter(session: Pick<Session, "state">, filter: SessionFilterValue) {
  if (filter === "all") return true
  return getSessionPresentation(session.state).filter === filter
}

/**
 * Sorts sessions by priority. Falls back to recency.
 * Uses `_createTimeMs` if available (e.g., on SearchableSession) to avoid redundant Date.parse overhead.
 */
export function compareSessionsForTriage<
  T extends Pick<Session, "state" | "createTime"> & { _createTimeMs?: number },
>(a: T, b: T) {
  const priorityDelta =
    getSessionPresentation(a.state).priority - getSessionPresentation(b.state).priority
  if (priorityDelta !== 0) return priorityDelta
  const aTime = a._createTimeMs ?? Date.parse(a.createTime)
  const bTime = b._createTimeMs ?? Date.parse(b.createTime)
  return bTime - aTime
}

export function getSessionFilterCounts(sessions: Pick<Session, "state">[]) {
  const counts: Record<SessionFilterValue, number> = {
    all: sessions.length,
    needs_feedback: 0,
    running: 0,
    failed: 0,
    completed: 0,
  }

  for (const session of sessions) {
    const bucket = getSessionPresentation(session.state).filter
    if (bucket !== "all") {
      counts[bucket] += 1
    }
  }

  return counts
}
