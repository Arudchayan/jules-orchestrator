import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Session, Source } from "./jules-api";
import { getLastRun, getNextRun } from "./scheduler";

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

    // Templates
    templates: Template[];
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
        (set) => ({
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

            // Templates
            templates: [],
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
