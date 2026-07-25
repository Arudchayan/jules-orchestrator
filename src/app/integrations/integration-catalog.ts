import type { ElementType } from "react"
import {
  Bell,
  MessageSquare,
  Plug,
  RefreshCw,
  Settings2,
  Workflow,
  Wrench,
} from "lucide-react"

import type { IntegrationTypeDefinition, SecretScopeOption } from "./types"

export const SECRET_SCOPES: SecretScopeOption[] = [
  {
    value: "webhook_verification",
    label: "Webhook verification",
    description: "Validate incoming webhooks using signing secrets.",
  },
  {
    value: "api_access",
    label: "API access",
    description: "Call third-party APIs for data and actions.",
  },
  {
    value: "notifications",
    label: "Notifications",
    description: "Send notifications and summaries to external channels.",
  },
]

export const INTEGRATION_ICONS: Record<string, ElementType> = {
  slack: MessageSquare,
  github_actions: Workflow,
  linear: Wrench,
}

export function getIntegrationIcon(type: string): ElementType {
  return INTEGRATION_ICONS[type] || Plug
}

export const CATEGORY_ICONS: Record<string, ElementType> = {
  notification: Bell,
  ci: RefreshCw,
  issue: Settings2,
}

export const INTEGRATION_TYPES: IntegrationTypeDefinition[] = [
  {
    type: "slack",
    name: "Slack",
    description: "Receive notifications and interact with Jules",
    category: "notification",
    webhookUrl: "/api/webhooks/slack",
    fields: [
      { key: "botToken", label: "Bot Token", type: "password", required: true },
      { key: "defaultChannel", label: "Default Channel", type: "text", required: true },
      { key: "signingSecret", label: "Signing Secret", type: "password" },
    ],
  },
  {
    type: "github_actions",
    name: "GitHub Actions",
    description: "Monitor CI runs and coordinate Jules follow-up",
    category: "ci",
    webhookUrl: "/api/webhooks/github",
    fields: [
      { key: "token", label: "Personal Access Token", type: "password", required: true },
      { key: "webhookSecret", label: "Webhook Secret", type: "password" },
    ],
  },
  {
    type: "linear",
    name: "Linear",
    description: "Create sessions from Linear issues",
    category: "issue",
    webhookUrl: "/api/webhooks/linear",
    fields: [
      { key: "apiKey", label: "API Key", type: "password", required: true },
      { key: "webhookSecret", label: "Webhook Secret", type: "password" },
    ],
  },
]

export const INTEGRATION_TYPES_MAP = new Map(INTEGRATION_TYPES.map((t) => [t.type, t]))
