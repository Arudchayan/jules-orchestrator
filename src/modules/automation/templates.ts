import type { AutomationWorkflowStepInputContract } from "@/modules/contracts/automation"

export type AutomationTemplateMetadata = {
  id: string
  name: string
  description: string
  category: "linear" | "quality" | "maintenance" | "inbox" | "hygiene"
  trigger: "manual" | "schedule" | "webhook"
  tags: string[]
  steps: AutomationWorkflowStepInputContract[]
}

export const AUTOMATION_STARTER_TEMPLATES: readonly AutomationTemplateMetadata[] = [
  {
    id: "linear-bug",
    name: "Linear bug triage",
    description: "Open a Jules session from a Linear bug report and track follow-up.",
    category: "linear",
    trigger: "webhook",
    tags: ["linear", "bug", "triage"],
    steps: [
      {
        id: "create-linear-session",
        type: "create_session",
        name: "Open Jules session",
        config: { prompt: "Triage the linked Linear bug and propose a fix." },
      },
      {
        id: "approval",
        type: "approval",
        name: "Operator approval",
        config: { message: "Review the generated plan before execution." },
      },
    ],
  },
  {
    id: "flaky-test",
    name: "Flaky test investigator",
    description: "Collect failing test context and start a focused repair session.",
    category: "quality",
    trigger: "webhook",
    tags: ["ci", "tests", "flake"],
    steps: [
      {
        id: "investigate-flake",
        type: "create_session",
        name: "Investigate failing test",
        config: { prompt: "Reproduce the failing test and identify whether it is flaky." },
      },
      {
        id: "wait-for-pr",
        type: "wait_state",
        name: "Wait for PR",
        config: { state: "COMPLETED", timeoutSeconds: 3600 },
      },
    ],
  },
  {
    id: "dep-bump",
    name: "Dependency bump",
    description: "Review dependency updates, run checks, and prepare a safe upgrade branch.",
    category: "maintenance",
    trigger: "manual",
    tags: ["dependencies", "security", "upgrade"],
    steps: [
      {
        id: "dependency-review",
        type: "create_session",
        name: "Review dependency update",
        config: { prompt: "Review the dependency update, run checks, and summarize risk." },
      },
    ],
  },
  {
    id: "bulk-waiting",
    name: "Bulk waiting-session follow-up",
    description: "Find sessions waiting on operators and send a standard follow-up.",
    category: "inbox",
    trigger: "manual",
    tags: ["inbox", "waiting", "operators"],
    steps: [
      {
        id: "approval",
        type: "approval",
        name: "Confirm bulk follow-up",
        config: { message: "Confirm the selected waiting sessions before notifying operators." },
      },
      {
        id: "notify",
        type: "notify",
        name: "Notify operators",
        config: { channel: "slack", message: "Sessions are waiting on operator feedback." },
      },
    ],
  },
  {
    id: "nightly-hygiene",
    name: "Nightly hygiene",
    description: "Run an overnight sweep for stale sessions, failed runs, and cleanup tasks.",
    category: "hygiene",
    trigger: "schedule",
    tags: ["nightly", "stale", "cleanup"],
    steps: [
      {
        id: "stale-sweep",
        type: "create_session",
        name: "Sweep stale sessions",
        config: { prompt: "Find stale sessions, failed runs, and cleanup candidates." },
        parallelGroupId: "nightly",
        waitForAll: true,
      },
      {
        id: "notify-summary",
        type: "notify",
        name: "Send summary",
        config: { channel: "slack", message: "Nightly hygiene sweep finished." },
        parallelGroupId: "nightly",
      },
    ],
  },
]
