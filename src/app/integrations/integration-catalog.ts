import type { ElementType } from "react"
import {
  Bell,
  Bug,
  GitBranch,
  Plug,
  RefreshCw,
  Settings2,
  Shield,
  Users,
} from "lucide-react"
import {
  SiDatadog,
  SiDiscord,
  SiGithubactions,
  SiJira,
  SiLinear,
  SiRailway,
  SiRender,
  SiSlack,
  SiSentry,
  SiSnyk,
  SiVercel,
} from "react-icons/si"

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
    description: "Send alerts and summaries to external channels.",
  },
]

export const INTEGRATION_ICONS: Record<string, ElementType> = {
  vercel: SiVercel,
  github_actions: SiGithubactions,
  slack: SiSlack,
  discord: SiDiscord,
  sentry: SiSentry,
  railway: SiRailway,
  render: SiRender,
  linear: SiLinear,
  jira: SiJira,
  teams: Users,
  snyk: SiSnyk,
  datadog: SiDatadog,
}

export function getIntegrationIcon(type: string): ElementType {
  return INTEGRATION_ICONS[type] || Plug
}

export const CATEGORY_ICONS: Record<string, ElementType> = {
  deployment: GitBranch,
  ci: RefreshCw,
  notification: Bell,
  monitoring: Bug,
  issue: Settings2,
  security: Shield,
}

export const INTEGRATION_TYPES_MAP = new Map<string, IntegrationTypeDefinition>();

export const INTEGRATION_TYPES: IntegrationTypeDefinition[] = [
  {
    type: "vercel",
    name: "Vercel",
    description: "Monitor deployments and auto-fix build failures",
    category: "deployment",
    fields: [
      { key: "token", label: "API Token", type: "password", required: true },
      { key: "webhookSecret", label: "Webhook Secret", type: "password" },
      { key: "projectFilter", label: "Project Filter (optional)", type: "text" },
    ],
  },
  {
    type: "github_actions",
    name: "GitHub Actions",
    description: "Monitor CI runs and auto-fix test failures",
    category: "ci",
    fields: [
      { key: "token", label: "Personal Access Token", type: "password", required: true },
      { key: "webhookSecret", label: "Webhook Secret", type: "password" },
    ],
  },
  {
    type: "slack",
    name: "Slack",
    description: "Receive notifications and interact with Jules",
    category: "notification",
    fields: [
      { key: "botToken", label: "Bot Token", type: "password", required: true },
      { key: "defaultChannel", label: "Default Channel", type: "text", required: true },
      { key: "signingSecret", label: "Signing Secret", type: "password" },
    ],
  },
  {
    type: "discord",
    name: "Discord",
    description: "Receive notifications in Discord channels",
    category: "notification",
    fields: [{ key: "webhookUrl", label: "Webhook URL", type: "password", required: true }],
  },
  {
    type: "sentry",
    name: "Sentry",
    description: "Auto-fix production errors detected by Sentry",
    category: "monitoring",
    fields: [
      { key: "authToken", label: "Auth Token", type: "password", required: true },
      { key: "organization", label: "Organization Slug", type: "text", required: true },
      { key: "webhookSecret", label: "Webhook Secret", type: "password" },
    ],
  },
  {
    type: "railway",
    name: "Railway",
    description: "Monitor Railway deployments",
    category: "deployment",
    fields: [{ key: "token", label: "API Token", type: "password", required: true }],
  },
  {
    type: "render",
    name: "Render",
    description: "Monitor Render deployments",
    category: "deployment",
    fields: [{ key: "apiKey", label: "API Key", type: "password", required: true }],
  },
  {
    type: "linear",
    name: "Linear",
    description: "Create sessions from Linear issues",
    category: "issue",
    fields: [
      { key: "apiKey", label: "API Key", type: "password", required: true },
      { key: "webhookSecret", label: "Webhook Secret", type: "password" },
    ],
  },
  {
    type: "jira",
    name: "Jira",
    description: "Create sessions from Jira issues",
    category: "issue",
    fields: [
      { key: "email", label: "Email", type: "text", required: true },
      { key: "apiToken", label: "API Token", type: "password", required: true },
      { key: "domain", label: "Jira Domain (e.g., company.atlassian.net)", type: "text", required: true },
    ],
  },
  {
    type: "teams",
    name: "Microsoft Teams",
    description: "Send notifications to Teams channels",
    category: "notification",
    fields: [{ key: "webhookUrl", label: "Incoming Webhook URL", type: "password", required: true }],
  },
  {
    type: "snyk",
    name: "Snyk",
    description: "Auto-fix security vulnerabilities",
    category: "security",
    fields: [
      { key: "token", label: "API Token", type: "password", required: true },
      { key: "organizationId", label: "Organization ID", type: "text", required: true },
    ],
  },
  {
    type: "datadog",
    name: "Datadog",
    description: "Monitor application performance",
    category: "monitoring",
    fields: [
      { key: "apiKey", label: "API Key", type: "password", required: true },
      { key: "appKey", label: "Application Key", type: "password", required: true },
    ],
  },
]

for (const typeDef of INTEGRATION_TYPES) {
  INTEGRATION_TYPES_MAP.set(typeDef.type, typeDef);
}

export const WEBHOOK_PATHS: Record<string, string> = {
  vercel: "vercel",
  github_actions: "github",
}
