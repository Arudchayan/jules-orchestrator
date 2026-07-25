import type { InboxColumn } from "@/modules/inbox"

import { computeTriageScore } from "./triage-score"
import type { JulesSessionSnapshotRecord, TelemetryInboxCard } from "./types"

function mapSnapshotToColumn(
  snapshot: Pick<JulesSessionSnapshotRecord, "state" | "hasPr">,
): InboxColumn {
  switch (snapshot.state) {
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
      return snapshot.hasPr ? "review" : "done"
    default:
      return "done"
  }
}

function timestampForSnapshot(
  snapshot: Pick<JulesSessionSnapshotRecord, "createTime" | "updateTime">,
): number {
  const updatedAtMs = snapshot.updateTime?.getTime()
  if (updatedAtMs !== undefined && Number.isFinite(updatedAtMs)) {
    return updatedAtMs
  }

  const createdAtMs = snapshot.createTime?.getTime()
  if (createdAtMs !== undefined && Number.isFinite(createdAtMs)) {
    return createdAtMs
  }

  return 0
}

export function projectInboxCard(snapshot: JulesSessionSnapshotRecord): TelemetryInboxCard {
  return {
    id: snapshot.julesSessionId,
    title: snapshot.title || snapshot.prompt || snapshot.julesSessionId,
    column: mapSnapshotToColumn(snapshot),
    state: snapshot.state,
    hasPullRequest: snapshot.hasPr,
    isFailed: snapshot.state === "FAILED",
    triageScore: computeTriageScore({
      state: snapshot.state,
      minutesWaiting: snapshot.minutesWaiting,
      hasPr: snapshot.hasPr,
    }),
    updatedAtMs: timestampForSnapshot(snapshot),
    minutesWaiting: snapshot.minutesWaiting,
    url: snapshot.url,
    failReasonRaw: snapshot.failReasonRaw,
    lastAgentQuestion: snapshot.lastAgentQuestion,
  }
}
