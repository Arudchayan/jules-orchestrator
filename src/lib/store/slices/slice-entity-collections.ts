import type { StateCreator } from "zustand";
import type { AppState } from "../app-state-types";
import { computeJobSchedule } from "../scheduled-job-helpers";

type EntityCollectionsSlice = Pick<
  AppState,
  | "templates"
  | "setTemplates"
  | "addTemplate"
  | "updateTemplate"
  | "removeTemplate"
  | "models"
  | "setModels"
  | "addModel"
  | "updateModel"
  | "removeModel"
  | "setDefaultModel"
  | "scheduledJobs"
  | "setScheduledJobs"
  | "addScheduledJob"
  | "updateScheduledJob"
  | "removeScheduledJob"
  | "recalculateScheduledJobs"
  | "alertRules"
  | "setAlertRules"
  | "addAlertRule"
  | "updateAlertRule"
  | "removeAlertRule"
  | "skills"
  | "setSkills"
  | "addSkill"
  | "updateSkill"
  | "removeSkill"
  | "runbooks"
  | "setRunbooks"
  | "addRunbook"
  | "updateRunbook"
  | "removeRunbook"
  | "agentGroups"
  | "setAgentGroups"
  | "addAgentGroup"
  | "updateAgentGroup"
  | "removeAgentGroup"
>;

export const createEntityCollectionsSlice: StateCreator<
  AppState,
  [],
  [],
  EntityCollectionsSlice
> = (set) => ({
  templates: [],
  setTemplates: (templates) => set({ templates }),
  addTemplate: (template) => set((state) => ({ templates: [...state.templates, template] })),
  updateTemplate: (id, updates) =>
    set((state) => ({
      templates: state.templates.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    })),
  removeTemplate: (id) =>
    set((state) => ({
      templates: state.templates.filter((t) => t.id !== id),
    })),

  models: [],
  setModels: (models) => set({ models }),
  addModel: (model) => set((state) => ({ models: [...state.models, model] })),
  updateModel: (id, updates) =>
    set((state) => ({
      models: state.models.map((m) => (m.id === id ? { ...m, ...updates } : m)),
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
          : j,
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

  alertRules: [],
  setAlertRules: (rules) => set({ alertRules: rules }),
  addAlertRule: (rule) => set((state) => ({ alertRules: [...state.alertRules, rule] })),
  updateAlertRule: (id, updates) =>
    set((state) => ({
      alertRules: state.alertRules.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    })),
  removeAlertRule: (id) =>
    set((state) => ({
      alertRules: state.alertRules.filter((r) => r.id !== id),
    })),

  skills: [],
  setSkills: (skills) => set({ skills }),
  addSkill: (skill) => set((state) => ({ skills: [skill, ...state.skills] })),
  updateSkill: (id, updates) =>
    set((state) => ({
      skills: state.skills.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    })),
  removeSkill: (id) =>
    set((state) => ({
      skills: state.skills.filter((s) => s.id !== id),
    })),

  runbooks: [],
  setRunbooks: (runbooks) => set({ runbooks }),
  addRunbook: (runbook) => set((state) => ({ runbooks: [runbook, ...state.runbooks] })),
  updateRunbook: (id, updates) =>
    set((state) => ({
      runbooks: state.runbooks.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    })),
  removeRunbook: (id) =>
    set((state) => ({
      runbooks: state.runbooks.filter((r) => r.id !== id),
    })),

  agentGroups: [],
  setAgentGroups: (groups) => set({ agentGroups: groups }),
  addAgentGroup: (group) => set((state) => ({ agentGroups: [group, ...state.agentGroups] })),
  updateAgentGroup: (id, updates) =>
    set((state) => ({
      agentGroups: state.agentGroups.map((g) => (g.id === id ? { ...g, ...updates } : g)),
    })),
  removeAgentGroup: (id) =>
    set((state) => ({
      agentGroups: state.agentGroups.filter((g) => g.id !== id),
    })),
});
