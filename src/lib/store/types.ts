// Workflow Types
export interface WorkflowStep {
    id: string;
    name?: string;
    type:
        | "create_session"
        | "wait_state"
        | "notify"
        | "condition"
        | "approval"
        | "session"
        | "delay"
        | "notification"
        | "agent_group";
    config: Record<string, unknown>;
    nextStepId?: string;
    conditionTrueStepId?: string;
    conditionFalseStepId?: string;
    parallelGroupId?: string;
    waitForAll?: boolean;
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
