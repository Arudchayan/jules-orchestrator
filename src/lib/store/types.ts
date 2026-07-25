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
