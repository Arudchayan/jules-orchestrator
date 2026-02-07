// Core types for all integrations

export type IntegrationType =
  | "vercel"
  | "github_actions"
  | "github_secret_scanning"
  | "secret_scanning"
  | "coverage"
  | "visual_regression"
  | "slack"
  | "discord"
  | "sentry"
  | "railway"
  | "render"
  | "flyio"
  | "netlify"
  | "jira"
  | "linear"
  | "github_issues"
  | "teams"
  | "email"
  | "datadog"
  | "newrelic"
  | "snyk"
  | "dependabot"
  | "percy"
  | "chromatic"
  | "logrocket"
  | "fullstory";

export type EventType =
  // Deployment events
  | "deployment.created"
  | "deployment.ready"
  | "deployment.error"
  | "deployment.cancelled"
  // CI/CD events
  | "ci.started"
  | "ci.completed"
  | "ci.failed"
  // Error monitoring events
  | "error.new"
  | "error.regression"
  | "error.spike"
  // Issue events
  | "issue.created"
  | "issue.updated"
  | "issue.assigned"
  // Security events
  | "vulnerability.detected"
  | "vulnerability.fixed"
  // PR events
  | "pr.created"
  | "pr.merged"
  | "pr.review_requested";

export interface IntegrationConfig {
  type: IntegrationType;
  name: string;
  enabled: boolean;
  credentials: Record<string, string>;
  settings: Record<string, unknown>;
}

export interface IntegrationEvent {
  id: string;
  type: EventType;
  source: IntegrationType;
  timestamp: string;
  payload: Record<string, unknown>;
  metadata?: {
    repoOwner?: string;
    repoName?: string;
    branch?: string;
    commit?: string;
    url?: string;
  };
}

export interface WebhookPayload {
  event: EventType;
  data: Record<string, unknown>;
  timestamp: string;
  signature?: string;
}

export interface TriggerContext {
  source: string;
  event: IntegrationEvent;
  variables: Record<string, unknown>;
}

// Session creation request from integrations
export interface AutoFixRequest {
  title: string;
  prompt: string;
  sourceId: string;
  branch?: string;
  context: {
    errorLogs?: string;
    stackTrace?: string;
    buildOutput?: string;
    relatedFiles?: string[];
    previousAttempts?: number;
  };
  priority: "low" | "medium" | "high" | "critical";
  triggeredBy: TriggerContext;
}

// Notification payload
export interface NotificationPayload {
  type: "info" | "success" | "warning" | "error";
  title: string;
  message: string;
  channels: ("slack" | "discord" | "email" | "teams" | "webhook")[];
  data?: {
    sessionId?: string;
    prUrl?: string;
    deploymentUrl?: string;
    actionUrl?: string;
    buttons?: Array<{
      text: string;
      url: string;
      style?: "primary" | "danger";
    }>;
  };
}

// Integration handler interface
export interface IntegrationHandler {
  type: IntegrationType;
  validateConfig(config: Record<string, unknown>): Promise<boolean>;
  parseWebhook(payload: unknown, headers: Record<string, string>): Promise<IntegrationEvent | null>;
  verifySignature(payload: string, signature: string, secret: string): boolean;
  createAutoFixRequest?(event: IntegrationEvent): Promise<AutoFixRequest | null>;
  sendNotification?(notification: NotificationPayload): Promise<void>;
}

// Workflow trigger types
export interface WorkflowTrigger {
  id: string;
  type: "webhook" | "schedule" | "integration" | "manual";
  config: Record<string, unknown>;
}

// Analytics types
export interface SessionMetrics {
  totalDuration: number;
  tokensUsed: number;
  estimatedCost: number;
  linesChanged: number;
  filesChanged: number;
  success: boolean;
}

export interface DailyMetrics {
  date: string;
  sessionsCreated: number;
  sessionsCompleted: number;
  sessionsFailed: number;
  prsCreated: number;
  prsMerged: number;
  totalTokens: number;
  estimatedCost: number;
  byTrigger: Record<string, number>;
}
