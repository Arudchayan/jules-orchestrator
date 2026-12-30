import type {
  JulesSessionSnapshotRecord,
  JulesSessionSnapshotSource,
  MergeSnapshotOptions,
  SessionStateTransitionInput,
} from "./types"
import {
  computeMinutesWaiting as coreComputeMinutesWaiting,
  detectTransition as coreDetectTransition,
  extractFailReason as coreExtractFailReason,
  mergeSnapshot as coreMergeSnapshot,
} from "./sync-core.mjs"

export function extractFailReason(session: unknown): string | null {
  return coreExtractFailReason(session)
}

export function computeMinutesWaiting(
  snapshot: Pick<JulesSessionSnapshotRecord, "state" | "createTime" | "updateTime">,
  now = new Date(),
): number | null {
  return coreComputeMinutesWaiting(snapshot, now)
}

export function detectTransition(
  previous: Pick<JulesSessionSnapshotRecord, "julesSessionId" | "state"> | null,
  next: Pick<JulesSessionSnapshotRecord, "julesSessionId" | "state">,
  observedAt = new Date(),
): SessionStateTransitionInput | null {
  return coreDetectTransition(previous, next, observedAt)
}

export function mergeSnapshot(
  previous: JulesSessionSnapshotRecord | null,
  session: JulesSessionSnapshotSource,
  options: MergeSnapshotOptions = {},
): JulesSessionSnapshotRecord {
  return coreMergeSnapshot(previous, session, options) as JulesSessionSnapshotRecord
}
