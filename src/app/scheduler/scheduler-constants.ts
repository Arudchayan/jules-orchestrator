export const DEFAULT_CRON = "0 0 * * *"

export const CRON_PRESETS = [
  { label: "Every minute", value: "* * * * *" },
  { label: "Every hour", value: "0 * * * *" },
  { label: "Every day at midnight", value: "0 0 * * *" },
  { label: "Every day at 8 AM", value: "0 8 * * *" },
  { label: "Every Monday at 9 AM", value: "0 9 * * 1" },
  { label: "First of the month", value: "0 0 1 * *" },
] as const
