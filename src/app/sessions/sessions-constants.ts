import type { OnboardingStep } from "@/components/onboarding-tour"

export const ACTIVE_STATES = new Set([
  "QUEUED",
  "PLANNING",
  "IN_PROGRESS",
  "AWAITING_PLAN_APPROVAL",
  "AWAITING_USER_FEEDBACK",
])

export const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
})

export const sessionsTourSteps: OnboardingStep[] = [
  {
    id: "create-session",
    title: "Create a new session",
    description: "Start a new Jules session for your next automation task.",
    targetSelector: '[data-tour="sessions-new"]',
  },
  {
    id: "search",
    title: "Search across sessions",
    description: "Use keywords to quickly find sessions by title or prompt.",
    targetSelector: '[data-tour="sessions-search"]',
  },
  {
    id: "filter",
    title: "Filter by status",
    description: "Narrow down sessions to active, completed, or failed work.",
    targetSelector: '[data-tour="sessions-filters"]',
  },
  {
    id: "actions",
    title: "Review session details",
    description: "Open a session to view progress, or use actions to clean up.",
    targetSelector: '[data-tour="sessions-table"]',
  },
]
