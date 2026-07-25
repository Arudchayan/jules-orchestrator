import type { StateCreator } from "zustand";
import type { AppState } from "../app-state-types";
import { computeJobSchedule } from "../scheduled-job-helpers";

// ---------------------------------------------------------------------------
// Entity slice helpers — each returns a small group of state + actions so the
// composed slice creator stays well under the max-lines-per-function limit.
// ---------------------------------------------------------------------------

const createTemplateActions = (set: Parameters<StateCreator<AppState>>[0]) => ({
  templates: [] as AppState["templates"],
  setTemplates: (templates: AppState["templates"]) => set({ templates }),
  addTemplate: (template: AppState["templates"][number]) =>
    set((state: AppState) => ({ templates: [...state.templates, template] })),
  updateTemplate: (id: string, updates: Partial<AppState["templates"][number]>) =>
    set((state: AppState) => ({
      templates: state.templates.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    })),
  removeTemplate: (id: string) =>
    set((state: AppState) => ({
      templates: state.templates.filter((t) => t.id !== id),
    })),
});

const createScheduledJobActions = (set: Parameters<StateCreator<AppState>>[0]) => ({
  scheduledJobs: [] as AppState["scheduledJobs"],
  setScheduledJobs: (jobs: AppState["scheduledJobs"]) => set({ scheduledJobs: jobs }),
  addScheduledJob: (job: AppState["scheduledJobs"][number]) =>
    set((state: AppState) => {
      const now = new Date();
      const schedule = computeJobSchedule(job, now);
      return {
        scheduledJobs: [...state.scheduledJobs, { ...job, ...schedule }],
      };
    }),
  updateScheduledJob: (id: string, updates: Partial<AppState["scheduledJobs"][number]>) =>
    set((state: AppState) => ({
      scheduledJobs: state.scheduledJobs.map((j) =>
        j.id === id
          ? {
              ...j,
              ...updates,
              ...("cron" in updates || "enabled" in updates
                ? computeJobSchedule({ ...j, ...updates }, new Date())
                : {}),
            }
          : j,
      ),
    })),
  removeScheduledJob: (id: string) =>
    set((state: AppState) => ({
      scheduledJobs: state.scheduledJobs.filter((j) => j.id !== id),
    })),
  recalculateScheduledJobs: () =>
    set((state: AppState) => {
      const now = new Date();
      return {
        scheduledJobs: state.scheduledJobs.map((job) => ({
          ...job,
          ...computeJobSchedule(job, now),
        })),
      };
    }),
});

type EntityCollectionsSlice = Pick<
  AppState,
  | "templates"
  | "setTemplates"
  | "addTemplate"
  | "updateTemplate"
  | "removeTemplate"
  | "scheduledJobs"
  | "setScheduledJobs"
  | "addScheduledJob"
  | "updateScheduledJob"
  | "removeScheduledJob"
  | "recalculateScheduledJobs"
>;

export const createEntityCollectionsSlice: StateCreator<
  AppState,
  [],
  [],
  EntityCollectionsSlice
> = (set) => ({
  ...createTemplateActions(set),
  ...createScheduledJobActions(set),
});
