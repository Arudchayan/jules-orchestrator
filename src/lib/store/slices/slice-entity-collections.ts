import type { StateCreator } from "zustand";
import type { AppState } from "../app-state-types";
import { computeJobSchedule } from "../scheduled-job-helpers";
import { addItem, removeById, updateById } from "./entity-crud-helpers";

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
  addTemplate: (template) =>
    set((state) => ({ templates: addItem(state.templates, template) })),
  updateTemplate: (id, updates) =>
    set((state) => ({ templates: updateById(state.templates, id, updates) })),
  removeTemplate: (id) =>
    set((state) => ({ templates: removeById(state.templates, id) })),

  models: [],
  setModels: (models) => set({ models }),
  addModel: (model) => set((state) => ({ models: addItem(state.models, model) })),
  updateModel: (id, updates) =>
    set((state) => ({ models: updateById(state.models, id, updates) })),
  removeModel: (id) => set((state) => ({ models: removeById(state.models, id) })),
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
        scheduledJobs: addItem(state.scheduledJobs, { ...job, ...schedule }),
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
    set((state) => ({ scheduledJobs: removeById(state.scheduledJobs, id) })),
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
  addAlertRule: (rule) =>
    set((state) => ({ alertRules: addItem(state.alertRules, rule) })),
  updateAlertRule: (id, updates) =>
    set((state) => ({ alertRules: updateById(state.alertRules, id, updates) })),
  removeAlertRule: (id) =>
    set((state) => ({ alertRules: removeById(state.alertRules, id) })),

  skills: [],
  setSkills: (skills) => set({ skills }),
  addSkill: (skill) => set((state) => ({ skills: addItem(state.skills, skill, true) })),
  updateSkill: (id, updates) =>
    set((state) => ({ skills: updateById(state.skills, id, updates) })),
  removeSkill: (id) => set((state) => ({ skills: removeById(state.skills, id) })),

  runbooks: [],
  setRunbooks: (runbooks) => set({ runbooks }),
  addRunbook: (runbook) =>
    set((state) => ({ runbooks: addItem(state.runbooks, runbook, true) })),
  updateRunbook: (id, updates) =>
    set((state) => ({ runbooks: updateById(state.runbooks, id, updates) })),
  removeRunbook: (id) =>
    set((state) => ({ runbooks: removeById(state.runbooks, id) })),

  agentGroups: [],
  setAgentGroups: (groups) => set({ agentGroups: groups }),
  addAgentGroup: (group) =>
    set((state) => ({ agentGroups: addItem(state.agentGroups, group, true) })),
  updateAgentGroup: (id, updates) =>
    set((state) => ({ agentGroups: updateById(state.agentGroups, id, updates) })),
  removeAgentGroup: (id) =>
    set((state) => ({ agentGroups: removeById(state.agentGroups, id) })),
});
