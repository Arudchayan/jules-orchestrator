import type {
    BackupData,
    WorkflowExportData,
    RunbookExportData,
    SkillExportData,
    AlertRuleExportData,
    IncidentExportData,
    TemplateExportData,
    AIModelExportData,
    ScheduledJobExportData,
} from "./types";

// eslint-disable-next-line complexity
export function validateImportData(json: unknown): json is BackupData {
    if (typeof json !== "object" || json === null) return false;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = json as any;

    // Basic structural check
    if (typeof data.version !== "number") return false;
    if (!data.data || typeof data.data !== "object") return false;

    // Check if it's a full backup
    if (data.type === "workflow" || data.type === "runbook") return false;

    const d = data.data;
    return (
        Array.isArray(d.workflows) &&
        Array.isArray(d.templates) &&
        Array.isArray(d.skills) &&
        Array.isArray(d.scheduledJobs) &&
        Array.isArray(d.models) &&
        (d.theme === "dark" || d.theme === "light" || d.theme === "system") &&
        typeof d.debugMode === "boolean"
    );
}

export function validateWorkflowImport(json: unknown): json is WorkflowExportData {
    if (typeof json !== "object" || json === null) return false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = json as any;

    return (
        data.version === 1 &&
        data.type === "workflow" &&
        typeof data.data === "object" &&
        typeof data.data.id === "string" &&
        typeof data.data.name === "string" &&
        Array.isArray(data.data.steps)
    );
}

export function validateRunbookImport(json: unknown): json is RunbookExportData {
    if (typeof json !== "object" || json === null) return false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = json as any;

    return (
        data.version === 1 &&
        data.type === "runbook" &&
        typeof data.data === "object" &&
        typeof data.data.id === "string" &&
        typeof data.data.name === "string" &&
        Array.isArray(data.data.steps) &&
        Array.isArray(data.data.alertIds) &&
        Array.isArray(data.data.scheduleIds)
    );
}

export function validateSkillImport(json: unknown): json is SkillExportData {
    if (typeof json !== "object" || json === null) return false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = json as any;

    return (
        data.version === 1 &&
        data.type === "skill" &&
        typeof data.data === "object" &&
        typeof data.data.id === "string" &&
        typeof data.data.name === "string" &&
        typeof data.data.code === "string"
    );
}

export function validateAlertRuleImport(json: unknown): json is AlertRuleExportData {
    if (typeof json !== "object" || json === null) return false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = json as any;

    return (
        data.version === 1 &&
        data.type === "alertRule" &&
        typeof data.data === "object" &&
        typeof data.data.id === "string" &&
        typeof data.data.name === "string" &&
        Array.isArray(data.data.conditions) &&
        Array.isArray(data.data.escalations)
    );
}

export function validateIncidentImport(json: unknown): json is IncidentExportData {
    if (typeof json !== "object" || json === null) return false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = json as any;

    return (
        data.version === 1 &&
        data.type === "incident" &&
        typeof data.data === "object" &&
        typeof data.data.id === "string" &&
        typeof data.data.title === "string" &&
        typeof data.data.status === "string" &&
        typeof data.data.severity === "string"
    );
}

export function validateTemplateImport(json: unknown): json is TemplateExportData {
    if (typeof json !== "object" || json === null) return false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = json as any;

    return (
        data.version === 1 &&
        data.type === "template" &&
        typeof data.data === "object" &&
        typeof data.data.id === "string" &&
        typeof data.data.name === "string" &&
        typeof data.data.prompt === "string"
    );
}

export function validateModelImport(json: unknown): json is AIModelExportData {
    if (typeof json !== "object" || json === null) return false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = json as any;

    return (
        data.version === 1 &&
        data.type === "model" &&
        typeof data.data === "object" &&
        typeof data.data.id === "string" &&
        typeof data.data.name === "string" &&
        typeof data.data.provider === "string" &&
        typeof data.data.description === "string" &&
        typeof data.data.contextWindow === "string"
    );
}

export function validateScheduledJobImport(json: unknown): json is ScheduledJobExportData {
    if (typeof json !== "object" || json === null) return false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = json as any;

    return (
        data.version === 1 &&
        data.type === "scheduledJob" &&
        typeof data.data === "object" &&
        typeof data.data.id === "string" &&
        typeof data.data.workflowId === "string" &&
        typeof data.data.cron === "string" &&
        typeof data.data.enabled === "boolean"
    );
}
