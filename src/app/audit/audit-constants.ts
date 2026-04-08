export const AUDIT_DATE_RANGE_OPTIONS = [
  { value: "all", label: "All time", rangeMs: null as number | null },
  { value: "24h", label: "Last 24 hours", rangeMs: 24 * 60 * 60 * 1000 },
  { value: "7d", label: "Last 7 days", rangeMs: 7 * 24 * 60 * 60 * 1000 },
  { value: "30d", label: "Last 30 days", rangeMs: 30 * 24 * 60 * 60 * 1000 },
] as const;
