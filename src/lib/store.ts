import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getLastRun, getNextRun } from "./scheduler";
import { getJulesClient, getSessionId, type Session, type Source } from "./jules-api";

// Workflow Types
export interface WorkflowStep {
    id: string;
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
    createdAt: string;
    updatedAt: string;
}

export interface WorkflowRunResult {
    sessionIds: string[];
    skippedSteps: { id: string; type: WorkflowStep["type"]; reason: string }[];
}

export interface ScheduledJob {
    id: string;
    workflowId: string;
    cron: string;
    enabled: boolean;
    lastRun?: string;
    nextRun?: string;
}

export interface Template {
    id: string;
    name: string;
    prompt: string;
    sourceId?: string;
    branch?: string;
}

// Store
interface AppState {
    // Settings
    theme: "dark" | "light" | "system";
    setTheme: (theme: "dark" | "light" | "system") => void;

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

    // Scheduled Jobs
    scheduledJobs: ScheduledJob[];
    addScheduledJob: (job: ScheduledJob) => void;
    updateScheduledJob: (id: string, job: Partial<ScheduledJob>) => void;
    removeScheduledJob: (id: string) => void;
    recalculateScheduledJobs: () => void;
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

                for (const step of workflow.steps) {
                    if (step.type === "session") {
                        const prompt = typeof step.config.prompt === "string" ? step.config.prompt.trim() : "";
                        if (!prompt) {
                            skippedSteps.push({
                                id: step.id,
                                type: step.type,
                                reason: "Missing prompt template.",
                            });
                            continue;
                        }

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
                        continue;
                    }

                    if (step.type === "delay") {
                        const delay = Number(step.config.delay);
                        if (Number.isFinite(delay) && delay > 0) {
                            await new Promise((resolve) => {
                                setTimeout(resolve, delay * 1000);
                            });
                        }
                        continue;
                    }

                    skippedSteps.push({
                        id: step.id,
                        type: step.type,
                        reason: "Step type not supported yet.",
                    });
                }

                return { sessionIds, skippedSteps };
            },

            // Templates
            templates: [],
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

            // Scheduled Jobs
            scheduledJobs: [],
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
        }),
        {
            name: "jules-orchestrator-store",
            partialize: (state) => ({
                theme: state.theme,
                workflows: state.workflows,
                templates: state.templates,
                scheduledJobs: state.scheduledJobs,
            }),
        }
    )
);
