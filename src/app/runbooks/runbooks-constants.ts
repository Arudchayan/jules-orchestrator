import type { AlertOption } from "./runbooks-types"

export const ALERT_OPTIONS: AlertOption[] = [
  {
    id: "dependabot-critical",
    name: "Critical dependency vulnerability",
    description: "Triggered when Dependabot flags a critical security advisory.",
    severity: "critical",
  },
  {
    id: "service-degradation",
    name: "Service degradation warning",
    description: "Fires when latency or error rate thresholds are exceeded.",
    severity: "high",
  },
  {
    id: "oncall-handoff",
    name: "On-call handoff",
    description: "Alerts when primary coverage changes or escalations occur.",
    severity: "medium",
  },
]

export const SEVERITY_STYLES: Record<AlertOption["severity"], string> = {
  critical: "border-destructive/30 bg-destructive/10 text-destructive",
  high: "border-accent/30 bg-accent/10 text-accent",
  medium: "border-primary/30 bg-primary/10 text-primary",
  low: "border-primary/30 bg-primary/10 text-primary",
}
