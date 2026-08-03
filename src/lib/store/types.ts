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

export interface Template {
    id: string;
    name: string;
    prompt: string;
    category?: string;
    sourceId?: string;
    branch?: string;
}
