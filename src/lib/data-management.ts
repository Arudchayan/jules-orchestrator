import { useAppStore, type Workflow, type Template, type ScheduledJob, type AIModel, type CustomSkill, type Runbook, type AlertRule } from "./store";
import { logger } from "@/lib/logger";

interface BackupData {
    version: number;
    timestamp: string;
    data: {
        workflows: Workflow[];
        templates: Template[];
        skills: CustomSkill[];
        scheduledJobs: ScheduledJob[];
        models: AIModel[];
        theme: "dark" | "light" | "system";
        debugMode: boolean;
    };
}

interface WorkflowExportData {
    version: number;
    type: "workflow";
    timestamp: string;
    data: Workflow;
}

interface RunbookExportData {
    version: number;
    type: "runbook";
    timestamp: string;
    data: Runbook;
}

interface SkillExportData {
    version: number;
    type: "skill";
    timestamp: string;
    data: CustomSkill;
}

interface AlertRuleExportData {
    version: number;
    type: "alertRule";
    timestamp: string;
    data: AlertRule;
}

interface IncidentExportData {
    version: number;
    type: "incident";
    timestamp: string;
    // We export the incident with its events and without count fields since those are computed
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data: any;
}

interface TemplateExportData {
    version: number;
    type: "template";
    timestamp: string;
    data: Template;
}

interface AIModelExportData {
    version: number;
    type: "model";
    timestamp: string;
    data: AIModel;
}

interface ScheduledJobExportData {
    version: number;
    type: "scheduledJob";
    timestamp: string;
    data: ScheduledJob;
}

const BACKUP_VERSION = 1;

export function exportData(): void {
    const state = useAppStore.getState();
    const backup: BackupData = {
        version: BACKUP_VERSION,
        timestamp: new Date().toISOString(),
        data: {
            workflows: state.workflows,
            templates: state.templates,
            skills: state.skills,
            scheduledJobs: state.scheduledJobs,
            models: state.models,
            theme: state.theme,
            debugMode: state.debugMode,
        },
    };

    downloadJson(backup, `jules-backup-${new Date().toISOString().substring(0, 10)}.json`);
}

export function exportWorkflow(workflow: Workflow): void {
    const exportData: WorkflowExportData = {
        version: BACKUP_VERSION,
        type: "workflow",
        timestamp: new Date().toISOString(),
        data: workflow,
    };

    const filename = `workflow-${workflow.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportData, filename);
}

export function exportRunbook(runbook: Runbook): void {
    const exportData: RunbookExportData = {
        version: BACKUP_VERSION,
        type: "runbook",
        timestamp: new Date().toISOString(),
        data: runbook,
    };

    const filename = `runbook-${runbook.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportData, filename);
}

export function exportSkill(skill: CustomSkill): void {
    const exportData: SkillExportData = {
        version: BACKUP_VERSION,
        type: "skill",
        timestamp: new Date().toISOString(),
        data: skill,
    };

    const filename = `skill-${skill.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportData, filename);
}

export function exportAlertRule(rule: AlertRule): void {
    const exportData: AlertRuleExportData = {
        version: BACKUP_VERSION,
        type: "alertRule",
        timestamp: new Date().toISOString(),
        data: rule,
    };

    const filename = `alertrule-${rule.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportData, filename);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function exportIncident(incident: any): void {
    const exportData: IncidentExportData = {
        version: BACKUP_VERSION,
        type: "incident",
        timestamp: new Date().toISOString(),
        data: incident,
    };

    const filename = `incident-${incident.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportData, filename);
}

export function exportTemplate(template: Template): void {
    const exportData: TemplateExportData = {
        version: BACKUP_VERSION,
        type: "template",
        timestamp: new Date().toISOString(),
        data: template,
    };

    const filename = `template-${template.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportData, filename);
}

export function exportModel(model: AIModel): void {
    const exportData: AIModelExportData = {
        version: BACKUP_VERSION,
        type: "model",
        timestamp: new Date().toISOString(),
        data: model,
    };

    const filename = `model-${model.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportData, filename);
}

export function exportScheduledJob(job: ScheduledJob): void {
    const exportData: ScheduledJobExportData = {
        version: BACKUP_VERSION,
        type: "scheduledJob",
        timestamp: new Date().toISOString(),
        data: job,
    };

    const filename = `scheduledjob-${job.id}.json`;
    downloadJson(exportData, filename);
}

function downloadJson(data: unknown, filename: string): void {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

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

function validateWorkflowImport(json: unknown): json is WorkflowExportData {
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

function validateRunbookImport(json: unknown): json is RunbookExportData {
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

function validateSkillImport(json: unknown): json is SkillExportData {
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

function validateAlertRuleImport(json: unknown): json is AlertRuleExportData {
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

function validateTemplateImport(json: unknown): json is TemplateExportData {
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

function validateModelImport(json: unknown): json is AIModelExportData {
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

function validateScheduledJobImport(json: unknown): json is ScheduledJobExportData {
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

export function importData(jsonData: string): { success: boolean; message: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateImportData(parsed)) {
            return { success: false, message: "Invalid backup file format or version." };
        }

        const { data } = parsed;
        const store = useAppStore.getState();

        // Batch updates are not strictly necessary with Zustand but good practice if we had a single set state
        // Here we just call the setters sequentially
        store.setWorkflows(data.workflows);
        store.setTemplates(data.templates);
        store.setSkills(data.skills);
        store.setScheduledJobs(data.scheduledJobs);
        store.setModels(data.models);
        store.setTheme(data.theme);
        store.setDebugMode(data.debugMode);

        return { success: true, message: "Data restored successfully." };
    } catch (e) {
        logger.error({ err: e }, "Import failed:");
        return { success: false, message: "Failed to parse backup file." };
    }
}

/**
 * Creates a clone of a workflow with regenerated IDs for the workflow and all steps.
 */
function createWorkflowClone(workflow: Workflow, suffix: string): Workflow {
    // Generate new ID for the workflow
    const newWorkflowId = crypto.randomUUID();

    // Map old step IDs to new step IDs
    const stepIdMap = new Map<string, string>();
    workflow.steps.forEach(step => {
        stepIdMap.set(step.id, crypto.randomUUID());
    });

    // Clone steps with new IDs and update references
    const newSteps = workflow.steps.map(step => {
        const newId = stepIdMap.get(step.id)!;

        return {
            ...step,
            id: newId,
            // Update references if they exist
            nextStepId: step.nextStepId ? stepIdMap.get(step.nextStepId) || step.nextStepId : undefined,
            conditionTrueStepId: step.conditionTrueStepId ? stepIdMap.get(step.conditionTrueStepId) || step.conditionTrueStepId : undefined,
            conditionFalseStepId: step.conditionFalseStepId ? stepIdMap.get(step.conditionFalseStepId) || step.conditionFalseStepId : undefined,
        };
    });

    return {
        ...workflow,
        id: newWorkflowId,
        name: `${workflow.name}${suffix}`,
        steps: newSteps,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };
}

export function importWorkflow(jsonData: string): { success: boolean; message: string; workflowId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateWorkflowImport(parsed)) {
            return { success: false, message: "Invalid workflow file format." };
        }

        const workflow = parsed.data;
        const store = useAppStore.getState();

        const newWorkflow = createWorkflowClone(workflow, " (Imported)");
        store.addWorkflow(newWorkflow);

        return { success: true, message: "Workflow imported successfully.", workflowId: newWorkflow.id };
    } catch (e) {
        logger.error({ err: e }, "Workflow import failed:");
        return { success: false, message: "Failed to parse workflow file." };
    }
}

export function duplicateWorkflow(workflow: Workflow): { success: boolean; message: string; workflowId?: string } {
    try {
        const store = useAppStore.getState();
        const newWorkflow = createWorkflowClone(workflow, " (Copy)");
        store.addWorkflow(newWorkflow);

        return { success: true, message: "Workflow duplicated successfully.", workflowId: newWorkflow.id };
    } catch (e) {
        logger.error({ err: e }, "Workflow duplication failed:");
        return { success: false, message: "Failed to duplicate workflow." };
    }
}



export function duplicateRunbook(runbook: Runbook): { success: boolean; message: string; runbookId?: string } {
    try {
        const store = useAppStore.getState();

        const newRunbookId = crypto.randomUUID();
        const newSteps = runbook.steps.map(step => ({
            ...step,
            id: crypto.randomUUID(),
        }));

        const newRunbook: Runbook = {
            ...runbook,
            id: newRunbookId,
            name: `${runbook.name} (Copy)`,
            steps: newSteps,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        store.addRunbook(newRunbook);

        return { success: true, message: "Runbook duplicated successfully.", runbookId: newRunbook.id };
    } catch (e) {
        logger.error({ err: e }, "Runbook duplication failed:");
        return { success: false, message: "Failed to duplicate runbook." };
    }
}

export function importRunbook(jsonData: string): { success: boolean; message: string; runbookId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateRunbookImport(parsed)) {
            return { success: false, message: "Invalid runbook file format." };
        }

        const runbook = parsed.data;
        const store = useAppStore.getState();

        const newRunbookId = crypto.randomUUID();
        const newSteps = runbook.steps.map(step => ({
            ...step,
            id: crypto.randomUUID(),
        }));

        const newRunbook: Runbook = {
            ...runbook,
            id: newRunbookId,
            name: `${runbook.name} (Imported)`,
            steps: newSteps,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        store.addRunbook(newRunbook);

        return { success: true, message: "Runbook imported successfully.", runbookId: newRunbook.id };
    } catch (e) {
        logger.error({ err: e }, "Runbook import failed:");
        return { success: false, message: "Failed to parse runbook file." };
    }
}

export function importSkill(jsonData: string): { success: boolean; message: string; skillId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateSkillImport(parsed)) {
            return { success: false, message: "Invalid skill file format." };
        }

        const skill = parsed.data;
        const store = useAppStore.getState();

        const newSkill: CustomSkill = {
            ...skill,
            id: crypto.randomUUID(),
            name: `${skill.name} (Imported)`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        store.addSkill(newSkill);

        return { success: true, message: "Skill imported successfully.", skillId: newSkill.id };
    } catch (e) {
        logger.error({ err: e }, "Skill import failed:");
        return { success: false, message: "Failed to parse skill file." };
    }
}

export function duplicateAlertRule(rule: AlertRule): { success: boolean; message: string; alertRuleId?: string } {
    try {
        const store = useAppStore.getState();

        const newRuleId = crypto.randomUUID();
        const newConditions = rule.conditions.map(condition => ({
            ...condition,
            id: crypto.randomUUID(),
        }));
        const newEscalations = rule.escalations.map(escalation => ({
            ...escalation,
            id: crypto.randomUUID(),
        }));

        const newRule: AlertRule = {
            ...rule,
            id: newRuleId,
            name: `${rule.name} (Copy)`,
            conditions: newConditions,
            escalations: newEscalations,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        store.addAlertRule(newRule);

        return { success: true, message: "Alert rule duplicated successfully.", alertRuleId: newRule.id };
    } catch (e) {
        logger.error({ err: e }, "Alert rule duplication failed:");
        return { success: false, message: "Failed to duplicate alert rule." };
    }
}

export function importAlertRule(jsonData: string): { success: boolean; message: string; alertRuleId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateAlertRuleImport(parsed)) {
            return { success: false, message: "Invalid alert rule file format." };
        }

        const rule = parsed.data;
        const store = useAppStore.getState();

        const newRuleId = crypto.randomUUID();
        const newConditions = rule.conditions.map(condition => ({
            ...condition,
            id: crypto.randomUUID(),
        }));
        const newEscalations = rule.escalations.map(escalation => ({
            ...escalation,
            id: crypto.randomUUID(),
        }));

        const newRule: AlertRule = {
            ...rule,
            id: newRuleId,
            name: `${rule.name} (Imported)`,
            conditions: newConditions,
            escalations: newEscalations,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        store.addAlertRule(newRule);

        return { success: true, message: "Alert rule imported successfully.", alertRuleId: newRule.id };
    } catch (e) {
        logger.error({ err: e }, "Alert rule import failed:");
        return { success: false, message: "Failed to parse alert rule file." };
    }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function importIncident(jsonData: string): { success: boolean; message: string; incidentData?: any } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateIncidentImport(parsed)) {
            return { success: false, message: "Invalid incident file format." };
        }

        const incident = parsed.data;
        return { success: true, message: "Incident parsed successfully.", incidentData: incident };
    } catch (e) {
        logger.error({ err: e }, "Incident import failed:");
        return { success: false, message: "Failed to parse incident file." };
    }
}

export function importTemplate(jsonData: string): { success: boolean; message: string; templateId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateTemplateImport(parsed)) {
            return { success: false, message: "Invalid template file format." };
        }

        const template = parsed.data;
        const store = useAppStore.getState();

        const newTemplate: Template = {
            ...template,
            id: crypto.randomUUID(),
            name: `${template.name} (Imported)`,
        };

        // Note: Template interface in src/lib/store.ts does not include createdAt/updatedAt properties.
        store.addTemplate(newTemplate);

        return { success: true, message: "Template imported successfully.", templateId: newTemplate.id };
    } catch (e) {
        logger.error({ err: e }, "Template import failed:");
        return { success: false, message: "Failed to parse template file." };
    }
}

export function importModel(jsonData: string): { success: boolean; message: string; modelId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateModelImport(parsed)) {
            return { success: false, message: "Invalid model file format." };
        }

        const model = parsed.data;
        const store = useAppStore.getState();

        const newModel: AIModel = {
            ...model,
            id: crypto.randomUUID(),
            name: `${model.name} (Imported)`,
            isDefault: false, // Don't import as default automatically
        };

        store.addModel(newModel);

        return { success: true, message: "Model imported successfully.", modelId: newModel.id };
    } catch (e) {
        logger.error({ err: e }, "Model import failed:");
        return { success: false, message: "Failed to parse model file." };
    }
}

export function duplicateModel(model: AIModel): { success: boolean; message: string; modelId?: string } {
    try {
        const store = useAppStore.getState();

        const newModel: AIModel = {
            ...model,
            id: crypto.randomUUID(),
            name: `${model.name} (Copy)`,
            isDefault: false, // Clones shouldn't be default
        };

        store.addModel(newModel);

        return { success: true, message: "Model duplicated successfully.", modelId: newModel.id };
    } catch (e) {
        logger.error({ err: e }, "Model duplication failed:");
        return { success: false, message: "Failed to duplicate model." };
    }
}

export function duplicateScheduledJob(job: ScheduledJob): { success: boolean; message: string; jobId?: string } {
    try {
        const store = useAppStore.getState();

        const newJob: ScheduledJob = {
            ...job,
            id: crypto.randomUUID(),
            enabled: false, // Default to disabled for safety
            lastRun: undefined,
            nextRun: undefined,
            lastRunStatus: undefined,
            lastRunResult: undefined,
            runHistory: [],
        };

        store.addScheduledJob(newJob);

        return { success: true, message: "Scheduled job duplicated successfully.", jobId: newJob.id };
    } catch (e) {
        logger.error({ err: e }, "Scheduled job duplication failed:");
        return { success: false, message: "Failed to duplicate scheduled job." };
    }
}

export function importScheduledJob(jsonData: string): { success: boolean; message: string; jobId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateScheduledJobImport(parsed)) {
            return { success: false, message: "Invalid scheduled job file format." };
        }

        const job = parsed.data;
        const store = useAppStore.getState();

        const newJob: ScheduledJob = {
            ...job,
            id: crypto.randomUUID(),
            enabled: false, // Default to disabled for safety
            lastRun: undefined,
            nextRun: undefined,
            lastRunStatus: undefined,
            lastRunResult: undefined,
            runHistory: [],
        };

        store.addScheduledJob(newJob);

        return { success: true, message: "Scheduled job imported successfully.", jobId: newJob.id };
    } catch (e) {
        logger.error({ err: e }, "Scheduled job import failed:");
        return { success: false, message: "Failed to parse scheduled job file." };
    }
}

export function autoDetectAndImport(jsonData: string): { success: boolean; message: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (parsed && typeof parsed === "object") {
            if ("type" in parsed && typeof parsed.type === "string") {
                switch (parsed.type) {
                    case "workflow":
                        return importWorkflow(jsonData);
                    case "runbook":
                        return importRunbook(jsonData);
                    case "skill":
                        return importSkill(jsonData);
                    case "alertRule":
                        return importAlertRule(jsonData);
                    case "template":
                        return importTemplate(jsonData);
                    case "model":
                        return importModel(jsonData);
                    case "scheduledJob":
                        return importScheduledJob(jsonData);
                    case "incident":
                        return importIncident(jsonData);
                    default:
                        return { success: false, message: `Unsupported import type: ${parsed.type}` };
                }
            }

            if (validateImportData(parsed)) {
                return importData(jsonData);
            }
        }

        return { success: false, message: "Invalid import file format." };
    } catch (e) {
        logger.error({ err: e }, "Auto detect import failed:");
        return { success: false, message: "Failed to parse file as JSON." };
    }
}
