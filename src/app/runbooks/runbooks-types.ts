import type { Runbook } from "@/lib/store"

export type AlertOption = {
  id: string
  name: string
  description: string
  severity: "critical" | "high" | "medium" | "low"
}

export type SearchableRunbook = Runbook & { _searchIndex: string }

export type ScheduleOption = {
  id: string
  label: string
}
