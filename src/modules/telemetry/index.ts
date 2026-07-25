export const TELEMETRY_MODULE = "telemetry" as const

export { computeNextCursor, filterSessionsUpdatedAfter } from "./delta-sync"
export { classifyFailure } from "./failure-taxonomy"
export { projectInboxCard } from "./project-inbox-card"
export { isStuck } from "./stuck"
export {
  computeMinutesWaiting,
  detectTransition,
  extractFailReason,
  mergeSnapshot,
} from "./sync-sessions"
export { computeTriageScore } from "./triage-score"
export type { FailureCategory } from "./failure-taxonomy"
export type { StuckInput } from "./stuck"
export type { TriageScoreInput } from "./triage-score"
export type {
  JulesSessionSnapshotRecord,
  JulesSessionSnapshotSource,
  MergeSnapshotOptions,
  SessionStateTransitionInput,
  TelemetryInboxCard,
  TelemetrySnapshot,
  TelemetrySnapshotMetric,
} from "./types"
