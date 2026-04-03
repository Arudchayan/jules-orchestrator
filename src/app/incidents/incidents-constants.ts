import type { IncidentBadgeVariant } from "./incidents-types"

export const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
})

export const STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "investigating", label: "Investigating" },
  { value: "monitoring", label: "Monitoring" },
  { value: "resolved", label: "Resolved" },
] as const

export const SEVERITY_OPTIONS = [
  { value: "sev1", label: "Sev 1" },
  { value: "sev2", label: "Sev 2" },
  { value: "sev3", label: "Sev 3" },
  { value: "sev4", label: "Sev 4" },
] as const

export const EVENT_TYPES = [
  { value: "detection", label: "Detection" },
  { value: "impact", label: "Impact" },
  { value: "mitigation", label: "Mitigation" },
  { value: "update", label: "Update" },
  { value: "communication", label: "Communication" },
  { value: "resolution", label: "Resolution" },
] as const

export const STATUS_BADGE: Record<string, IncidentBadgeVariant> = {
  open: "destructive",
  investigating: "secondary",
  monitoring: "outline",
  resolved: "default",
}

export const SEVERITY_BADGE: Record<string, IncidentBadgeVariant> = {
  sev1: "destructive",
  sev2: "secondary",
  sev3: "outline",
  sev4: "default",
}
