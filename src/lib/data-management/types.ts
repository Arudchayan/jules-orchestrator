import type {
    Workflow,
    Template,
    ScheduledJob,
    AIModel,
    CustomSkill,
    Runbook,
    AlertRule,
    AgentGroup,
} from "../store";

export const BACKUP_VERSION = 1;

export interface BackupData {
    version: number;
    timestamp: string;
    data: {
        workflows: Workflow[];
        templates: Template[];
        skills: CustomSkill[];
        scheduledJobs: ScheduledJob[];
        models: AIModel[];
        agentGroups: AgentGroup[];
        theme: "dark" | "light" | "system";
        debugMode: boolean;
    };
}

export interface WorkflowExportData {
    version: number;
    type: "workflow";
    timestamp: string;
    data: Workflow;
}

export interface RunbookExportData {
    version: number;
    type: "runbook";
    timestamp: string;
    data: Runbook;
}

export interface SkillExportData {
    version: number;
    type: "skill";
    timestamp: string;
    data: CustomSkill;
}

export interface AlertRuleExportData {
    version: number;
    type: "alertRule";
    timestamp: string;
    data: AlertRule;
}

export interface IncidentExportData {
    version: number;
    type: "incident";
    timestamp: string;
    // We export the incident with its events and without count fields since those are computed
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data: any;
}

export interface TemplateExportData {
    version: number;
    type: "template";
    timestamp: string;
    data: Template;
}

export interface AIModelExportData {
    version: number;
    type: "model";
    timestamp: string;
    data: AIModel;
}

export interface ScheduledJobExportData {
    version: number;
    type: "scheduledJob";
    timestamp: string;
    data: ScheduledJob;
}

export interface AgentGroupExportData {
    version: number;
    type: "agentGroup";
    timestamp: string;
    data: AgentGroup;
}
