import { Badge, BadgeProps } from "@/components/ui/badge"

const SESSION_STATUS_VARIANTS: Record<string, BadgeProps["variant"]> = {
  QUEUED: "secondary",
  PLANNING: "default",
  AWAITING_PLAN_APPROVAL: "outline",
  AWAITING_USER_FEEDBACK: "outline",
  IN_PROGRESS: "default",
  PAUSED: "secondary",
  COMPLETED: "outline",
  FAILED: "destructive",
}

const SESSION_STATUS_LABELS: Record<string, string> = {
  QUEUED: "Queued",
  PLANNING: "Planning",
  AWAITING_PLAN_APPROVAL: "Awaiting Approval",
  AWAITING_USER_FEEDBACK: "Needs Feedback",
  IN_PROGRESS: "Running",
  PAUSED: "Paused",
  COMPLETED: "Completed",
  FAILED: "Failed",
}

const ANIMATING_STATES = ["IN_PROGRESS", "PLANNING"]

interface SessionStatusProps {
  state: string
}

export function SessionStatus({ state }: SessionStatusProps) {
  let className =
    "gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-[0.02em] shadow-sm shadow-black/5"

  if (state === "COMPLETED") {
    className += " border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-300"
  } else if (state === "FAILED") {
    className += " border-destructive/20"
  } else if (state === "IN_PROGRESS" || state === "PLANNING") {
    className += " border-primary/15 bg-primary/10 text-primary dark:border-primary/25 dark:bg-primary/15"
  } else if (state === "AWAITING_PLAN_APPROVAL" || state === "AWAITING_USER_FEEDBACK") {
    className += " border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-300"
  } else if (state === "QUEUED" || state === "PAUSED") {
    className += " border-border/80 bg-muted/60 text-muted-foreground"
  }

  return (
    <Badge
      variant={SESSION_STATUS_VARIANTS[state] || "secondary"}
      className={className}
    >
      <span className="relative mr-1.5 flex h-2 w-2">
        {ANIMATING_STATES.includes(state) && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75" />
        )}
        <span className="relative inline-flex rounded-full h-2 w-2 bg-current" />
      </span>
      {SESSION_STATUS_LABELS[state] || state}
    </Badge>
  )
}
