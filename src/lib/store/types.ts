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

export interface Workflow {
    id: string;
    name: string;
    description?: string;
    steps: WorkflowStep[];
    layoutJson?: string;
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

export interface Template {
    id: string;
    name: string;
    prompt: string;
    category?: string;
    sourceId?: string;
    branch?: string;
}
