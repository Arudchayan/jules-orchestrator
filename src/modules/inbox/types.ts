import type { Session } from "@/modules/jules-bridge"

export const INBOX_COLUMNS = ["needs_you", "running", "review", "done"] as const

export type InboxColumn = (typeof INBOX_COLUMNS)[number]

export type InboxView = "list" | "kanban"

export function isInboxView(value: string | null | undefined): value is InboxView {
  return value === "list" || value === "kanban"
}

export function isInboxColumn(value: string | null | undefined): value is InboxColumn {
  return INBOX_COLUMNS.includes(value as InboxColumn)
}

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
