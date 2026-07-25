export type AutomationTemplateMetadata = {
  id: string
  name: string
  description: string
  category: "linear" | "quality" | "maintenance" | "inbox" | "hygiene"
  trigger: "manual" | "schedule" | "webhook"
  tags: string[]
}

export const AUTOMATION_STARTER_TEMPLATES: readonly AutomationTemplateMetadata[] = [
  {
    id: "linear-bug",
    name: "Linear bug triage",
    description: "Open a Jules session from a Linear bug report and track follow-up.",
    category: "linear",
    trigger: "webhook",
    tags: ["linear", "bug", "triage"],
  },
  {
    id: "flaky-test",
    name: "Flaky test investigator",
    description: "Collect failing test context and start a focused repair session.",
    category: "quality",
    trigger: "webhook",
    tags: ["ci", "tests", "flake"],
  },
  {
    id: "dep-bump",
    name: "Dependency bump",
    description: "Review dependency updates, run checks, and prepare a safe upgrade branch.",
    category: "maintenance",
    trigger: "manual",
    tags: ["dependencies", "security", "upgrade"],
  },
  {
    id: "bulk-waiting",
    name: "Bulk waiting-session follow-up",
    description: "Find sessions waiting on operators and send a standard follow-up.",
    category: "inbox",
    trigger: "manual",
    tags: ["inbox", "waiting", "operators"],
  },
  {
    id: "nightly-hygiene",
    name: "Nightly hygiene",
    description: "Run an overnight sweep for stale sessions, failed runs, and cleanup tasks.",
    category: "hygiene",
    trigger: "schedule",
    tags: ["nightly", "stale", "cleanup"],
  },
]
