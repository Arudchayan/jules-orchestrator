import type { Session } from "../jules-api";
import type { ServerJulesClient } from "@/modules/jules-bridge/server-key";

export interface StepConfig {
  // Session step
  prompt?: string;
  title?: string;
  sourceId?: string;
  branch?: string;
  requirePlanApproval?: boolean;
  automationMode?: "AUTO_CREATE_PR";

  // Delay step
  delay?: number; // seconds
  timeoutSeconds?: number;

  // Condition step
  left?: string;
  operator?: "equals" | "not_equals" | "contains" | "greater_than" | "less_than" | "truthy";
  right?: string;

  // Notification step
  message?: string;
  channel?: "slack" | "discord" | "email" | "teams";
  channels?: ("slack" | "discord" | "email" | "teams")[];

  // Approval step
  approvers?: string[];
  timeoutMinutes?: number;
  autoApprove?: boolean;

  // Retry step
  maxRetries?: number;
  backoffMs?: number;
  retryOn?: string[]; // error patterns to retry on

  // Parallel step
  parallelSteps?: string[]; // IDs of steps to run in parallel
  waitForAll?: boolean;

  // Webhook step
  url?: string;
  method?: "GET" | "POST" | "PUT" | "PATCH";
  headers?: Record<string, string>;
  body?: string;

  // Agent Group step
  agentGroupId?: string;
  rpcMethod?: string;
  rpcParams?: Record<string, unknown>;
}

export interface WorkflowStep {
  id: string;
  type:
    | "create_session"
    | "wait_state"
    | "notify"
    | "session"
    | "condition"
    | "delay"
    | "notification"
    | "approval"
    | "retry"
    | "parallel"
    | "webhook"
    | "agent_group";
  name?: string;
  config: StepConfig;
  nextStepId?: string;
  conditionTrueStepId?: string;
  conditionFalseStepId?: string;
}

export interface Workflow {
  id: string;
  name: string;
  steps: WorkflowStep[];
}

export interface WorkflowApprovalState {
  approved: boolean;
  approvedBy?: string;
  approvedAt?: string;
  note?: string;
}

export interface WorkflowPendingApproval {
  stepId: string;
  message: string;
  requestedAt: string;
}

export interface WorkflowContext {
  variables: Record<string, unknown>;
  sessions: Record<string, Session>;
  outputs: Record<string, unknown>;
  errors: string[];
  approvals?: Record<string, WorkflowApprovalState>;
  pendingApproval?: WorkflowPendingApproval;
}

export interface WorkflowRunOptions {
  signal?: AbortSignal;
  triggerData?: Record<string, unknown>;
  onStepStart?: (stepId: string, stepType: string) => void;
  onStepComplete?: (stepId: string, output: unknown) => void;
  onStepError?: (stepId: string, error: string) => void;
  onApprovalRequired?: (stepId: string, requestId: string) => void;
  onSessionCreated?: (session: Session) => void;
  // Optional Jules client override (tests / callers that already resolved one).
  julesClient?: ServerJulesClient | null;
  // Owner whose vaulted server key the engine uses when no client is injected.
  julesUserId?: string | null;
}
