import { getSessionId, type Session } from "@/modules/jules-bridge"
import { isStuck } from "@/modules/telemetry/stuck"
import { computeTriageScore } from "@/modules/telemetry/triage-score"

import type { InboxCard, InboxColumn, InboxColumnMeta } from "./types"

export { buildStaleBanner } from "./degrade"
export type { StaleBanner, StaleBannerInput } from "./degrade"
export { INBOX_COLUMNS, type InboxCard, type InboxColumn, type InboxColumnMeta, type InboxView } from "./types"

export const INBOX_COLUMN_META: readonly InboxColumnMeta[] = [
  {
    id: "needs_you",
    label: "NeedsYou",
    description: "Sessions waiting for a reply, plan approval, or failure review.",
  },
  {
    id: "running",
    label: "Running",
    description: "Queued, planning, in-progress, and paused sessions.",
  },
  {
    id: "review",
    label: "Review",
    description: "Completed sessions with pull requests ready to review.",
  },
  {
    id: "done",
    label: "Done",
    description: "Completed sessions without a pull request.",
  },
] as const

function hasPullRequest(session: Pick<Session, "outputs">): boolean {
  return Boolean(
    session.outputs?.some((output) => Boolean(output.pullRequest?.url)),
  )
}

function timestampForSession(session: Pick<Session, "createTime" | "updateTime">): number {
  const updatedAtMs = Date.parse(session.updateTime)
  if (Number.isFinite(updatedAtMs)) return updatedAtMs

  const createdAtMs = Date.parse(session.createTime)
  if (Number.isFinite(createdAtMs)) return createdAtMs

  return 0
}

function minutesSinceTimestamp(timestampMs: number, nowMs = Date.now()): number | null {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return null

  const elapsedMs = nowMs - timestampMs
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 0

  return Math.floor(elapsedMs / 60_000)
}

export function mapSessionToColumn(session: Pick<Session, "state" | "outputs">): InboxColumn {
  switch (session.state) {
    case "AWAITING_USER_FEEDBACK":
    case "AWAITING_PLAN_APPROVAL":
    case "FAILED":
      return "needs_you"
    case "QUEUED":
    case "PLANNING":
    case "IN_PROGRESS":
    case "PAUSED":
      return "running"
    case "COMPLETED":
      return hasPullRequest(session) ? "review" : "done"
    case "STATE_UNSPECIFIED":
      return "done"
    default: {
      const _exhaustive: never = session.state
      return _exhaustive
    }
  }
}

export function toInboxCard(session: Session): InboxCard {
  const updatedAtMs = timestampForSession(session)
  const hasPullRequestValue = hasPullRequest(session)

  return {
    id: getSessionId(session),
    session,
    column: mapSessionToColumn(session),
    hasPullRequest: hasPullRequestValue,
    isFailed: session.state === "FAILED",
    isStuck: isStuck({
      state: session.state,
      minutesSinceActivity: minutesSinceTimestamp(updatedAtMs) ?? 0,
    }),
    triageScore: computeTriageScore({
      state: session.state,
      minutesWaiting: minutesSinceTimestamp(updatedAtMs),
      hasPr: hasPullRequestValue,
    }),
    updatedAtMs,
  }
}

function sortGroupForCard(card: InboxCard): number {
  switch (card.session.state) {
    case "AWAITING_USER_FEEDBACK":
    case "AWAITING_PLAN_APPROVAL":
      return 0
    case "FAILED":
      return 1
    case "QUEUED":
    case "PLANNING":
    case "IN_PROGRESS":
    case "PAUSED":
      return 2
    case "COMPLETED":
      return card.hasPullRequest ? 3 : 4
    case "STATE_UNSPECIFIED":
      return 4
    default: {
      const _exhaustive: never = card.session.state
      return _exhaustive
    }
  }
}

export function sortInboxCards(sessions: readonly Session[]): InboxCard[] {
  return sessions
    .map((session) => {
      const card = toInboxCard(session)
      return { card, sortGroup: sortGroupForCard(card) }
    })
    .sort((a, b) => {
      const groupDelta = a.sortGroup - b.sortGroup
      if (groupDelta !== 0) return groupDelta

      if (a.sortGroup === 0 || a.sortGroup === 2) {
        const staleDelta = a.card.updatedAtMs - b.card.updatedAtMs
        if (staleDelta !== 0) return staleDelta
      }

      const scoreDelta = (b.card.triageScore ?? 0) - (a.card.triageScore ?? 0)
      if (scoreDelta !== 0) return scoreDelta

      const timeDelta = b.card.updatedAtMs - a.card.updatedAtMs
      if (timeDelta !== 0) return timeDelta

      return a.card.id.localeCompare(b.card.id)
    })
    .map((wrapper) => wrapper.card)
}
