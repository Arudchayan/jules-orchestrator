import type { AlertCondition } from "@/lib/store"

export const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
})

export const CONDITION_FIELDS = [
  { value: "severity", label: "Severity" },
  { value: "source", label: "Source" },
  { value: "service", label: "Service" },
  { value: "environment", label: "Environment" },
  { value: "tag", label: "Tag" },
] as const

export const CONDITION_OPERATORS = [
  { value: "equals", label: "Equals" },
  { value: "not_equals", label: "Not equals" },
  { value: "contains", label: "Contains" },
  { value: "greater_than", label: "Greater than" },
  { value: "less_than", label: "Less than" },
] as const

export const CHANNEL_OPTIONS = [
  { value: "slack", label: "Slack" },
  { value: "email", label: "Email" },
  { value: "teams", label: "Teams" },
  { value: "discord", label: "Discord" },
  { value: "pagerduty", label: "PagerDuty" },
  { value: "webhook", label: "Webhook" },
] as const

export function createCondition(overrides: Partial<AlertCondition> = {}): AlertCondition {
  return {
    id: crypto.randomUUID(),
    field: "severity",
    operator: "equals",
    value: "high",
    ...overrides,
  }
}
