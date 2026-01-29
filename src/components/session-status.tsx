import { Badge, BadgeProps } from "@/components/ui/badge"

const SESSION_STATUS_VARIANTS: Record<string, BadgeProps["variant"]> = {
  QUEUED: "secondary",
  PLANNING: "default",
  AWAITING_PLAN_APPROVAL: "outline", // Changed to outline for visibility
  AWAITING_USER_FEEDBACK: "outline",
  IN_PROGRESS: "default",
  PAUSED: "secondary",
  COMPLETED: "default", // will style with success color if needed or use default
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

export interface SessionStatusProps {
  state: string
}

export function SessionStatus({ state }: SessionStatusProps) {
  // We can add custom classes for success if needed, as standard badge only has default/secondary/destructive/outline
  let className = ""
  if (state === "COMPLETED") {
    // Custom success style if not using a specific variant
    // For now we'll use default but maybe we want green.
    // We can use tailwind classes on the Badge
    className = "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 border-emerald-500/20"
  } else if (state === "AWAITING_PLAN_APPROVAL" || state === "AWAITING_USER_FEEDBACK") {
      className = "text-amber-600 dark:text-amber-400 border-amber-500/50"
  }

  return (
    <Badge
      variant={state !== "COMPLETED" ? SESSION_STATUS_VARIANTS[state] || "secondary" : "outline"}
      className={className}
    >
      <span className="relative flex h-2 w-2 mr-1.5">
        {ANIMATING_STATES.includes(state) && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75" />
        )}
        <span className="relative inline-flex rounded-full h-2 w-2 bg-current" />
      </span>
      {SESSION_STATUS_LABELS[state] || state}
    </Badge>
  )
}
