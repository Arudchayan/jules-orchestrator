export const TELEMETRY_MODULE = "telemetry" as const

export { projectInboxCard } from "./project-inbox-card"
export {
  computeMinutesWaiting,
  detectTransition,
  extractFailReason,
  mergeSnapshot,
} from "./sync-sessions"
export type {
  JulesSessionSnapshotRecord,
  JulesSessionSnapshotSource,
  MergeSnapshotOptions,
  SessionStateTransitionInput,
  TelemetryInboxCard,
  TelemetrySnapshot,
  TelemetrySnapshotMetric,
} from "./types"
