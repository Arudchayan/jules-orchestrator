import { create } from "zustand";
import { persist } from "zustand/middleware";
import { toast } from "sonner";
import { getLastRun, getNextRun } from "./scheduler";
import { getJulesClient, getSessionId, type Session, type Source } from "./jules-api";

// Storage size limits to prevent localStorage quota issues
const MAX_STORE_SIZE_BYTES = 4 * 1024 * 1024; // 4MB limit (5MB is browser max)
const MAX_WORKFLOWS = 100;
const MAX_TEMPLATES = 50;
const MAX_SKILLS = 50;
const MAX_RUNBOOKS = 100;

/**
 * Checks if the state is within storage size limits
 * Logs a warning if approaching limit
 */
function checkStorageSize(state: unknown): void {
    try {
        const serialized = JSON.stringify(state);
        const sizeBytes = new Blob([serialized]).size;
        const percentUsed = (sizeBytes / MAX_STORE_SIZE_BYTES) * 100;

        if (sizeBytes > MAX_STORE_SIZE_BYTES * 0.8) {
            console.warn(
                `[Store] Storage usage at ${percentUsed.toFixed(1)}% (${(sizeBytes / 1024 / 1024).toFixed(2)}MB). ` +
                `Consider cleaning up old workflows/skills.`
            );
        }
    } catch {
        // Silently fail if size check errors
    }
}

// Workflow Types
export interface WorkflowStep {
    id: string;
    name?: string;
    type: "session" | "condition" | "delay" | "notification";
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

interface WorkflowRunResult {
    sessionIds: string[];
    skippedSteps: { id: string; type: WorkflowStep["type"]; reason: string }[];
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
}

// Model Types
export interface AIModel {
    id: string;
    provider: "OpenAI" | "Anthropic" | "Google" | "Meta" | "Mistral";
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

// Store
interface AppState {
    // Settings
    theme: "dark" | "light" | "system";
    setTheme: (theme: "dark" | "light" | "system") => void;

    // Debugging
    debugMode: boolean;
    setDebugMode: (debugMode: boolean) => void;

    // Session Cache
    sessions: Session[];
    setSessions: (sessions: Session[]) => void;
    addSession: (session: Session) => void;
    updateSession: (id: string, session: Partial<Session>) => void;
    removeSession: (id: string) => void;

    // Sources Cache
    sources: Source[];
    setSources: (sources: Source[]) => void;

    // Workflows
    workflows: Workflow[];
    setWorkflows: (workflows: Workflow[]) => void;
    addWorkflow: (workflow: Workflow) => void;
    updateWorkflow: (id: string, workflow: Partial<Workflow>) => void;
    removeWorkflow: (id: string) => void;
    runWorkflow: (id: string) => Promise<WorkflowRunResult>;

    // Templates
    templates: Template[];
    setTemplates: (templates: Template[]) => void;
    addTemplate: (template: Template) => void;
    updateTemplate: (id: string, template: Partial<Template>) => void;
    removeTemplate: (id: string) => void;

    // AI Models
    models: AIModel[];
    setModels: (models: AIModel[]) => void;
    updateModel: (id: string, model: Partial<AIModel>) => void;
    setDefaultModel: (id: string) => void;

    // Scheduled Jobs
    scheduledJobs: ScheduledJob[];
    setScheduledJobs: (jobs: ScheduledJob[]) => void;
    addScheduledJob: (job: ScheduledJob) => void;
    updateScheduledJob: (id: string, job: Partial<ScheduledJob>) => void;
    removeScheduledJob: (id: string) => void;
    recalculateScheduledJobs: () => void;

    // Alert Rules
    alertRules: AlertRule[];
    setAlertRules: (rules: AlertRule[]) => void;
    addAlertRule: (rule: AlertRule) => void;
    updateAlertRule: (id: string, rule: Partial<AlertRule>) => void;
    removeAlertRule: (id: string) => void;

    // Custom Skills
    skills: CustomSkill[];
    setSkills: (skills: CustomSkill[]) => void;
    addSkill: (skill: CustomSkill) => void;
    updateSkill: (id: string, skill: Partial<CustomSkill>) => void;
    removeSkill: (id: string) => void;

    // Runbooks
    runbooks: Runbook[];
    setRunbooks: (runbooks: Runbook[]) => void;
    addRunbook: (runbook: Runbook) => void;
    updateRunbook: (id: string, runbook: Partial<Runbook>) => void;
    removeRunbook: (id: string) => void;
}

const computeJobSchedule = (job: ScheduledJob, now: Date) => {
    return {
        lastRun: getLastRun(job.cron, now),
        nextRun: job.enabled ? getNextRun(job.cron, now) : undefined,
    };
};

export const useAppStore = create<AppState>()(
    persist(
        (set, get) => ({
            // Settings
            theme: "dark",
            setTheme: (theme) => set({ theme }),

            // Debugging
            debugMode: false,
            setDebugMode: (debugMode) => set({ debugMode }),

            // Sessions
            sessions: [],
            setSessions: (sessions) => set({ sessions }),
            addSession: (session) =>
                set((state) => ({ sessions: [session, ...state.sessions] })),
            updateSession: (id, updates) =>
                set((state) => ({
                    sessions: state.sessions.map((s) =>
                        s.id === id ? { ...s, ...updates } : s
                    ),
                })),
            removeSession: (id) =>
                set((state) => ({
                    sessions: state.sessions.filter((s) => s.id !== id),
                })),

            // Sources
            sources: [],
            setSources: (sources) => set({ sources }),

            // Workflows
            workflows: [],
            setWorkflows: (workflows) => set({ workflows }),
            addWorkflow: (workflow) =>
                set((state) => ({ workflows: [...state.workflows, workflow] })),
            updateWorkflow: (id, updates) =>
                set((state) => ({
                    workflows: state.workflows.map((w) =>
                        w.id === id ? { ...w, ...updates } : w
                    ),
                })),
            removeWorkflow: (id) =>
                set((state) => ({
                    workflows: state.workflows.filter((w) => w.id !== id),
                })),
            runWorkflow: async (workflowId) => {
                const workflow = get().workflows.find((item) => item.id === workflowId);
                if (!workflow) {
                    throw new Error("Workflow not found.");
                }
                if (workflow.steps.length === 0) {
                    throw new Error("Add at least one step before running this workflow.");
                }

                const client = getJulesClient();
                if (!client) {
                    throw new Error("Set your Jules API key in Settings before running workflows.");
                }

                let source = get().sources[0];
                if (!source) {
                    const sourceResponse = await client.listSources(1);
                    source = sourceResponse.sources?.[0];
                }

                if (!source) {
                    throw new Error("No repositories available. Connect one in Settings.");
                }

                const defaultBranch = source.githubRepo?.defaultBranch?.displayName || "main";
                const sessionIds: string[] = [];
                const skippedSteps: { id: string; type: WorkflowStep["type"]; reason: string }[] = [];

                // Execution Context
                const context: {
                    lastSession?: Session;
                    lastSessionId?: string;
                    lastStepType?: string;
                    lastStepId?: string;
                    stepResults: Record<string, unknown>;
                } = { stepResults: {} };

                // Helpers for logic evaluation
                const resolveValue = (val: unknown): any => {
                    if (typeof val !== "string") return val;
                    if (val === "$lastSessionState") return context.lastSession?.state;
                    if (val === "$lastSessionId") return context.lastSessionId;
                    if (val === "$lastStepType") return context.lastStepType;
                    if (val === "$lastStepId") return context.lastStepId;
                    return val;
                };

                const evaluate = (left: any, op: string, right: any): boolean => {
                    switch (op) {
                        case "equals": return left == right;
                        case "not_equals": return left != right;
                        case "contains": return String(left).includes(String(right));
                        case "greater_than": return Number(left) > Number(right);
                        case "less_than": return Number(left) < Number(right);
                        case "truthy": return !!left;
                        default: return !!left;
                    }
                };

                // Determine Start Step
                let currentStepId: string | undefined;

                // 1. Try to find start from layout (Visual Editor)
                if (workflow.layoutJson) {
                    try {
                        const layout = JSON.parse(workflow.layoutJson);
                        const startEdge = Array.isArray(layout.edges)
                            ? layout.edges.find((e: any) => e.source === "start")
                            : undefined;
                        if (startEdge) {
                            currentStepId = startEdge.target;
                        }
                    } catch (e) {
                        console.warn("Failed to parse layoutJson", e);
                    }
                }

                // 2. Fallback: Use first step in array if no layout or start edge found
                if (!currentStepId && workflow.steps.length > 0) {
                    currentStepId = workflow.steps[0].id;
                }

                let stepCount = 0;
                const MAX_STEPS = 100; // Circuit breaker for loops

                while (currentStepId && stepCount < MAX_STEPS) {
                    const step = workflow.steps.find((s) => s.id === currentStepId);
                    if (!step) break;

                    stepCount++;

                    let nextId: string | undefined = step.nextStepId;
                    context.lastStepId = step.id;
                    context.lastStepType = step.type;

                    try {
                        if (step.type === "session") {
                            const prompt = typeof step.config.prompt === "string" ? step.config.prompt.trim() : "";
                            if (!prompt) {
                                skippedSteps.push({
                                    id: step.id,
                                    type: step.type,
                                    reason: "Missing prompt template.",
                                });
                            } else {
                                const sourceOverride =
                                    typeof step.config.source === "string" ? step.config.source : source.name;
                                const branchOverride =
                                    typeof step.config.branch === "string" ? step.config.branch : defaultBranch;

                                const session = await client.createSession({
                                    prompt,
                                    title: workflow.name,
                                    sourceContext: {
                                        source: sourceOverride,
                                        githubRepoContext: { startingBranch: branchOverride },
                                    },
                                    requirePlanApproval: true,
                                });

                                sessionIds.push(getSessionId(session));
                                context.lastSession = session;
                                context.lastSessionId = getSessionId(session);
                                context.stepResults[step.id] = session;
                            }
                        } else if (step.type === "delay") {
                            const delay = Number(step.config.delay);
                            if (Number.isFinite(delay) && delay > 0) {
                                await new Promise((resolve) => {
                                    setTimeout(resolve, delay * 1000);
                                });
                            }
                        } else if (step.type === "notification") {
                            const message = step.config.message as string;
                            if (message) {
                                toast.info(message);
                            }
                        } else if (step.type === "condition") {
                            const left = resolveValue(step.config.left);
                            const right = resolveValue(step.config.right);
                            const op = (step.config.operator as string) || "truthy";
                            const result = evaluate(left, op, right);

                            context.stepResults[step.id] = { result };

                            if (result) {
                                if (step.conditionTrueStepId) nextId = step.conditionTrueStepId;
                            } else {
                                if (step.conditionFalseStepId) nextId = step.conditionFalseStepId;
                            }
                        } else {
                            skippedSteps.push({
                                id: step.id,
                                type: step.type,
                                reason: "Step type not supported yet.",
                            });
                        }
                    } catch (err) {
                        const message = err instanceof Error ? err.message : String(err);
                        console.error(`Step ${step.id} failed`, err);
                        skippedSteps.push({
                            id: step.id,
                            type: step.type,
                            reason: `Failed: ${message}`,
                        });
                    }

                    currentStepId = nextId;
                }

                return { sessionIds, skippedSteps };
            },

            // Templates
            templates: [
                {
                    id: "tpl-unit-test",
                    name: "Unit Test Generator",
                    prompt: "Analyze the selected file(s) and write comprehensive unit tests using Vitest/Jest. Cover edge cases and ensure 100% branch coverage where possible.",
                },
                {
                    id: "tpl-security",
                    name: "Security Auditor",
                    prompt: "Scan this codebase for common security vulnerabilities (OWASP Top 10), hardcoded secrets, and unsafe data handling. Suggest specific fixes.",
                },
                {
                    id: "tpl-refactor",
                    name: "Refactoring Assistant",
                    prompt: "Identify code smells, duplicated logic, and opportunities for performance optimization. Propose a cleaner, more modular architecture.",
                },
                {
                    id: "tpl-docs",
                    name: "Doc Writer",
                    prompt: "Generate comprehensive TSDoc/JSDoc comments for all exported classes, functions, and interfaces. Include @param, @returns, and @example tags.",
                }
            ],
            setTemplates: (templates) => set({ templates }),
            addTemplate: (template) =>
                set((state) => ({ templates: [...state.templates, template] })),
            updateTemplate: (id, updates) =>
                set((state) => ({
                    templates: state.templates.map((t) =>
                        t.id === id ? { ...t, ...updates } : t
                    ),
                })),
            removeTemplate: (id) =>
                set((state) => ({
                    templates: state.templates.filter((t) => t.id !== id),
                })),

            // AI Models
            models: [
                {
                    id: "gpt-4o",
                    provider: "OpenAI",
                    name: "GPT-4o",
                    description: "High-intelligence flagship model for complex tasks",
                    isEnabled: true,
                    isDefault: true,
                    contextWindow: "128k",
                },
                {
                    id: "claude-3-5-sonnet",
                    provider: "Anthropic",
                    name: "Claude 3.5 Sonnet",
                    description: "Balanced performance and speed with high reasoning",
                    isEnabled: true,
                    isDefault: false,
                    contextWindow: "200k",
                },
                {
                    id: "gemini-1-5-pro",
                    provider: "Google",
                    name: "Gemini 1.5 Pro",
                    description: "Massive context window and multimodal capabilities",
                    isEnabled: true,
                    isDefault: false,
                    contextWindow: "2M",
                },
                {
                    id: "llama-3-1-405b",
                    provider: "Meta",
                    name: "Llama 3.1 405B",
                    description: "State-of-the-art open source large language model",
                    isEnabled: false,
                    isDefault: false,
                    contextWindow: "128k",
                }
            ],
            setModels: (models) => set({ models }),
            updateModel: (id, updates) =>
                set((state) => ({
                    models: state.models.map((m) =>
                        m.id === id ? { ...m, ...updates } : m
                    ),
                })),
            setDefaultModel: (id) =>
                set((state) => ({
                    models: state.models.map((m) => ({
                        ...m,
                        isDefault: m.id === id,
                        isEnabled: m.id === id ? true : m.isEnabled,
                    })),
                })),

            // Scheduled Jobs
            scheduledJobs: [],
            setScheduledJobs: (jobs) => set({ scheduledJobs: jobs }),
            addScheduledJob: (job) =>
                set((state) => {
                    const now = new Date();
                    const schedule = computeJobSchedule(job, now);
                    return {
                        scheduledJobs: [...state.scheduledJobs, { ...job, ...schedule }],
                    };
                }),
            updateScheduledJob: (id, updates) =>
                set((state) => ({
                    scheduledJobs: state.scheduledJobs.map((j) =>
                        j.id === id
                            ? {
                                ...j,
                                ...updates,
                                ...("cron" in updates || "enabled" in updates
                                    ? computeJobSchedule({ ...j, ...updates }, new Date())
                                    : {}),
                            }
                            : j
                    ),
                })),
            removeScheduledJob: (id) =>
                set((state) => ({
                    scheduledJobs: state.scheduledJobs.filter((j) => j.id !== id),
                })),
            recalculateScheduledJobs: () =>
                set((state) => {
                    const now = new Date();
                    return {
                        scheduledJobs: state.scheduledJobs.map((job) => ({
                            ...job,
                            ...computeJobSchedule(job, now),
                        })),
                    };
                }),

            // Alert Rules
            alertRules: [],
            setAlertRules: (rules) => set({ alertRules: rules }),
            addAlertRule: (rule) =>
                set((state) => ({ alertRules: [...state.alertRules, rule] })),
            updateAlertRule: (id, updates) =>
                set((state) => ({
                    alertRules: state.alertRules.map((rule) =>
                        rule.id === id ? { ...rule, ...updates } : rule
                    ),
                })),
            removeAlertRule: (id) =>
                set((state) => ({
                    alertRules: state.alertRules.filter((rule) => rule.id !== id),
                })),

            // Custom Skills
            skills: [],
            setSkills: (skills) => set({ skills }),
            addSkill: (skill) =>
                set((state) => ({ skills: [skill, ...state.skills] })),
            updateSkill: (id, updates) =>
                set((state) => ({
                    skills: state.skills.map((s) =>
                        s.id === id ? { ...s, ...updates } : s
                    ),
                })),
            removeSkill: (id) =>
                set((state) => ({
                    skills: state.skills.filter((s) => s.id !== id),
                })),

            // Runbooks
            runbooks: [],
            setRunbooks: (runbooks) => set({ runbooks }),
            addRunbook: (runbook) =>
                set((state) => ({ runbooks: [runbook, ...state.runbooks] })),
            updateRunbook: (id, updates) =>
                set((state) => ({
                    runbooks: state.runbooks.map((r) =>
                        r.id === id ? { ...r, ...updates } : r
                    ),
                })),
            removeRunbook: (id) =>
                set((state) => ({
                    runbooks: state.runbooks.filter((r) => r.id !== id),
                })),
        }),
        {
            name: "jules-orchestrator-store",
            partialize: (state) => {
                // Limit array sizes to prevent storage bloat
                const limitedState = {
                    theme: state.theme,
                    debugMode: state.debugMode,
                    workflows: state.workflows.slice(0, MAX_WORKFLOWS),
                    templates: state.templates.slice(0, MAX_TEMPLATES),
                    scheduledJobs: state.scheduledJobs,
                    models: state.models,
                    skills: state.skills.slice(0, MAX_SKILLS),
                    runbooks: state.runbooks.slice(0, MAX_RUNBOOKS),
                };

                // Check storage size before persisting
                checkStorageSize(limitedState);

                return limitedState;
            },
        }
    )
);
