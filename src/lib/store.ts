import { create } from "zustand";
import { hasCycles } from "./workflow-engine.cycle-detector";
import { persist } from "zustand/middleware";
import { toast } from "sonner";
import { getLastRun, getNextRun } from "./scheduler";
import defaultTemplates from "./default-templates.json";
import { getJulesClient, getSessionId, type Session, type Source } from "./jules-api";

// Storage size limits to prevent localStorage quota issues
const MAX_STORE_SIZE_BYTES = 4 * 1024 * 1024; // 4MB limit (5MB is browser max)
const MAX_WORKFLOWS = 100;
const MAX_TEMPLATES = 50;
const MAX_SKILLS = 50;
const MAX_RUNBOOKS = 100;

let checkStorageTimeout: ReturnType<typeof setTimeout> | null = null;

/**
 * Checks if the state is within storage size limits
 * Logs a warning if approaching limit
 *
 * Optimization: Debounced by caller to prevent synchronous JSON.stringify blocking the main thread
 * during rapid state updates.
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
    notifications?: string[];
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
    addModel: (model: AIModel) => void;
    updateModel: (id: string, model: Partial<AIModel>) => void;
    removeModel: (id: string) => void;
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
            addWorkflow: (workflow) => {
                if (hasCycles(workflow)) {
                    throw new Error("Workflow contains infinite loops (cycles) and cannot be saved.");
                }
                set((state) => ({ workflows: [...state.workflows, workflow] }));
            },
            updateWorkflow: (id, updates) => {
                set((state) => {
                    const currentWorkflow = state.workflows.find(w => w.id === id);
                    if (currentWorkflow) {
                        const updatedWorkflow = { ...currentWorkflow, ...updates };
                        if (hasCycles(updatedWorkflow)) {
                            throw new Error("Workflow contains infinite loops (cycles) and cannot be saved.");
                        }
                    }

                    return {
                        workflows: state.workflows.map((w) =>
                            w.id === id ? { ...w, ...updates } : w
                        ),
                    };
                });
            },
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
                const notifications: string[] = [];

                // Execution Context
                const context = {
                    lastSessionId: undefined as string | undefined,
                    lastSessionState: undefined as string | undefined,
                    lastStepType: undefined as string | undefined,
                };

                // Create a map for O(1) step lookup
                const stepMap = new Map(workflow.steps.map(s => [s.id, s]));

                // Max steps safety limit to prevent infinite loops
                const MAX_EXECUTION_STEPS = 100;
                let executionCount = 0;

                // Start with the first step in the list (Visual Editor ensures this is the start node)
                let currentStep: WorkflowStep | undefined = workflow.steps[0];
                let wasJumped = false;

                while (currentStep && executionCount < MAX_EXECUTION_STEPS) {
                    executionCount++;

                    let nextStepId: string | undefined = undefined;

                    if (currentStep.type === "session") {
                        const prompt = typeof currentStep.config.prompt === "string" ? currentStep.config.prompt.trim() : "";
                        if (!prompt) {
                            skippedSteps.push({
                                id: currentStep.id,
                                type: currentStep.type,
                                reason: "Missing prompt template.",
                            });
                        } else {
                            const sourceOverride =
                                typeof currentStep.config.source === "string" ? currentStep.config.source : source.name;
                            const branchOverride =
                                typeof currentStep.config.branch === "string" ? currentStep.config.branch : defaultBranch;

                            try {
                                const session = await client.createSession({
                                    prompt,
                                    title: workflow.name,
                                    sourceContext: {
                                        source: sourceOverride,
                                        githubRepoContext: { startingBranch: branchOverride },
                                    },
                                    requirePlanApproval: true,
                                });
                                const sid = getSessionId(session);
                                sessionIds.push(sid);
                                context.lastSessionId = sid;
                                context.lastSessionState = session.state;
                            } catch (error) {
                                console.error("Session creation failed", error);
                                skippedSteps.push({
                                    id: currentStep.id,
                                    type: currentStep.type,
                                    reason: "Session creation failed: " + (error instanceof Error ? error.message : String(error)),
                                });
                            }
                        }
                    } else if (currentStep.type === "delay") {
                        const delay = Number(currentStep.config.delay);
                        if (Number.isFinite(delay) && delay > 0) {
                            await new Promise((resolve) => {
                                setTimeout(resolve, delay * 1000);
                            });
                        }
                    } else if (currentStep.type === "notification") {
                        const message = typeof currentStep.config.message === "string" ? currentStep.config.message : "";
                        if (message) {
                            toast.info(message, {
                                description: `Workflow: ${workflow.name}`,
                            });
                            notifications.push(message);
                        }
                    } else if (currentStep.type === "condition") {
                        // Evaluate Condition
                        const { left, operator, right } = currentStep.config as Record<string, string>;
                        let leftValue = left;

                        if (left === "$lastSessionState") leftValue = context.lastSessionState || "";
                        else if (left === "$lastSessionId") leftValue = context.lastSessionId || "";
                        else if (left === "$lastStepType") leftValue = context.lastStepType || "";

                        let isTrue = false;
                        const op = operator || "truthy";

                        if (op === "truthy") isTrue = !!leftValue;
                        else if (!leftValue) isTrue = false;
                        else if (op === "equals") isTrue = leftValue === right;
                        else if (op === "not_equals") isTrue = leftValue !== right;
                        else if (op === "contains") isTrue = String(leftValue).includes(right || "");
                        else {
                            const nLeft = parseFloat(leftValue);
                            const nRight = parseFloat(right || "0");
                            if (!isNaN(nLeft) && !isNaN(nRight)) {
                                if (op === "greater_than") isTrue = nLeft > nRight;
                                if (op === "less_than") isTrue = nLeft < nRight;
                            }
                        }

                        nextStepId = isTrue ? currentStep.conditionTrueStepId : currentStep.conditionFalseStepId;
                    } else {
                         skippedSteps.push({
                            id: currentStep.id,
                            type: currentStep.type,
                            reason: "Step type not supported.",
                        });
                    }

                    // Determine Next Step
                    if (!nextStepId) {
                        nextStepId = currentStep.nextStepId;
                    }

                    // Update context for next step
                    context.lastStepType = currentStep.type;

                    if (nextStepId) {
                        // Graph Navigation
                        currentStep = stepMap.get(nextStepId);
                        wasJumped = true;
                    } else if (!wasJumped) {
                        // Linear Fallback (only if we didn't jump here)
                        // This prevents "falling through" from a graph branch into unrelated linear steps
                        const currentIndex = workflow.steps.findIndex(s => s.id === currentStep?.id);
                        if (currentIndex >= 0 && currentIndex < workflow.steps.length - 1) {
                            currentStep = workflow.steps[currentIndex + 1];
                            wasJumped = false;
                        } else {
                            currentStep = undefined; // End of list
                        }
                    } else {
                        // End of branch
                        currentStep = undefined;
                    }
                }

                return { sessionIds, skippedSteps, notifications };
            },

            // Templates
            templates: [
                {
                    id: "tpl-unit-test",
                    name: "Unit Test Generator",
                    category: "Testing",
                    prompt: "Analyze the selected file(s) and write comprehensive unit tests using Vitest/Jest. Cover edge cases and ensure 100% branch coverage where possible.",
                },
                {
                    id: "tpl-security",
                    name: "Security Auditor",
                    category: "Security",
                    prompt: "Scan this codebase for common security vulnerabilities (OWASP Top 10), hardcoded secrets, and unsafe data handling. Suggest specific fixes.",
                },
                {
                    id: "tpl-refactor",
                    name: "Refactoring Assistant",
                    category: "Refactoring",
                    prompt: "Identify code smells, duplicated logic, and opportunities for performance optimization. Propose a cleaner, more modular architecture.",
                },
                {
                    id: "tpl-docs",
                    name: "Doc Writer",
                    category: "Documentation",
                    prompt: "Generate comprehensive TSDoc/JSDoc comments for all exported classes, functions, and interfaces. Include @param, @returns, and @example tags.",
                },
                ...defaultTemplates,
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
            addModel: (model) =>
                set((state) => ({ models: [...state.models, model] })),
            updateModel: (id, updates) =>
                set((state) => ({
                    models: state.models.map((m) =>
                        m.id === id ? { ...m, ...updates } : m
                    ),
                })),
            removeModel: (id) =>
                set((state) => ({
                    models: state.models.filter((m) => m.id !== id),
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
                    scheduledJobs: state.scheduledJobs.map(job => ({
                        ...job,
                        runHistory: job.runHistory ? job.runHistory.slice(-20) : undefined
                    })),
                    models: state.models,
                    skills: state.skills.slice(0, MAX_SKILLS),
                    runbooks: state.runbooks.slice(0, MAX_RUNBOOKS),
                };

                // Check storage size before persisting (debounced to avoid blocking main thread)
                if (checkStorageTimeout) {
                    clearTimeout(checkStorageTimeout);
                }

                checkStorageTimeout = setTimeout(() => {
                    checkStorageSize(limitedState);
                    checkStorageTimeout = null;
                }, 2000);

                return limitedState;
            },
        version: 1,
        migrate: (persistedState: unknown, version: number) => {
            const state = persistedState as Record<string, unknown>;
            if (version === 0) {
                // Inject any default templates from default-templates.json that are missing
                const existing = (state.templates as Array<{ id: string }> | undefined) ?? [];
                const existingIds = new Set(existing.map((t) => t.id));
                const missing = defaultTemplates.filter((t) => !existingIds.has(t.id));
                return { ...state, templates: [...existing, ...missing] };
            }
            return state;
        },
        }
    )
);
