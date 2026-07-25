import type { Session } from "@/modules/jules-bridge"

export const INBOX_COLUMNS = ["needs_you", "running", "review", "done"] as const

export type InboxColumn = (typeof INBOX_COLUMNS)[number]

export type InboxView = "list" | "kanban"

export type InboxCard = {
  id: string
  session: Session
  column: InboxColumn
  hasPullRequest: boolean
  isFailed: boolean
  isStuck?: boolean
  triageScore?: number
  updatedAtMs: number
}

export type InboxColumnMeta = {
  id: InboxColumn
  label: string
  description: string
}
