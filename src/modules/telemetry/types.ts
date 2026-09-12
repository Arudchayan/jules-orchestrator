import type { Session } from "@/modules/jules-bridge"
import type { InboxColumn } from "@/modules/inbox"

export type TelemetrySnapshotMetric = string | number | boolean | null

export interface TelemetrySnapshot {
  id: string
  capturedAt: string
  metrics: Record<string, TelemetrySnapshotMetric>
}

export type JulesSessionSnapshotRecord = {
  julesSessionId: string
  title: string | null
  state: string
  prompt: string | null
  source: string | null
  url: string | null
  hasPr: boolean
  failReasonRaw: string | null
  lastAgentQuestion: string | null
  minutesWaiting: number | null
  createTime: Date | null
  updateTime: Date | null
  rawJson: string | null
  syncedAt: Date
  userId: string | null
}

export type JulesSessionSnapshotSource = Partial<Omit<Session, "state">> & {
  state: string
  id?: string | null
  name?: string | null
  failReasonRaw?: unknown
  failureReason?: unknown
  error?: unknown
  errorMessage?: unknown
  lastAgentQuestion?: unknown
  agentQuestion?: unknown
  question?: unknown
  sessionFailed?: unknown
}

export type SessionStateTransitionInput = {
  julesSessionId: string
  fromState: string | null
  toState: string
  observedAt: Date
}

export type MergeSnapshotOptions = {
  now?: Date
  userId?: string | null
}

export type TelemetryInboxCard = {
  id: string
  title: string
  prompt: string
  column: InboxColumn
  state: string
  hasPullRequest: boolean
  isFailed: boolean
  isStuck?: boolean
  triageScore?: number
  updatedAtMs: number
  minutesWaiting: number | null
  url: string | null
  source: string | null
  repoLabel: string
  failReasonRaw: string | null
  lastAgentQuestion: string | null
  claimedBy?: string | null
  claimedAt?: string | null
}
