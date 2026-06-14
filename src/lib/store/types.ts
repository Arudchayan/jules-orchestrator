// Workflow Types
export interface WorkflowStep {
    id: string;
    name?: string;
    type: "session" | "condition" | "delay" | "notification" | "agent_group";
    config: Record<string, unknown>;
    nextStepId?: string;
    conditionTrueStepId?: string;
    conditionFalseStepId?: string;
}

export interface AgentGroup {
    id: string;
    name: string;
    description?: string;
    framework: "LangGraph" | "CrewAI" | "AutoGen" | "Custom";
    capabilities: string[];
    endpoint: string;
    createdAt: string;
    updatedAt: string;
}

export interface Workflow {
    id: string;
    name: string;
    description?: string;
    steps: WorkflowStep[];
    layoutJson?: string;
    createdAt: string;
    updatedAt: string;
}

// Alert Rules Types
export interface AlertCondition {
    id: string;
    field: string;
    operator: "equals" | "not_equals" | "contains" | "greater_than" | "less_than";
    value: string;
}

export interface AlertEscalationStep {
    id: string;
    delayMinutes: number;
    channels: string[];
    message?: string;
}

export interface AlertRule {
    id: string;
    name: string;
    enabled: boolean;
    conditions: AlertCondition[];
    channels: string[];
    message?: string;
    escalations: AlertEscalationStep[];
    createdAt: string;
    updatedAt: string;
}

export interface ScheduledJob {
    id: string;
    workflowId: string;
    cron: string;
    enabled: boolean;
    lastRun?: string;
    nextRun?: string;
    lastRunStatus?: "success" | "failure";
    lastRunResult?: string;
    runHistory?: { timestamp: string; status: "success" | "failure"; message: string }[];
}

// Model Types
export interface AIModel {
    id: string;
    provider: "OpenAI" | "Anthropic" | "Google" | "Meta" | "Mistral" | "Claude" | "Llama";
    name: string;
    description: string;
    isEnabled: boolean;
    isDefault: boolean;
    contextWindow: string;
}

export interface Template {
    id: string;
    name: string;
    prompt: string;
    category?: string;
    sourceId?: string;
    branch?: string;
}

// Custom Skill Types
export interface CustomSkill {
    id: string;
    name: string;
    description: string;
    code: string; // The TypeScript logic for the skill
    isEnabled: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface RunbookStep {
    id: string;
    title: string;
    detail?: string;
}

export interface Runbook {
    id: string;
    name: string;
    description?: string;
    steps: RunbookStep[];
    alertIds: string[];
    scheduleIds: string[];
    createdAt: string;
    updatedAt: string;
}
