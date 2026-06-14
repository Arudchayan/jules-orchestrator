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

const createModelActions = (set: Parameters<StateCreator<AppState>>[0]) => ({
  models: [] as AppState["models"],
  setModels: (models: AppState["models"]) => set({ models }),
  addModel: (model: AppState["models"][number]) =>
    set((state: AppState) => ({ models: [...state.models, model] })),
  updateModel: (id: string, updates: Partial<AppState["models"][number]>) =>
    set((state: AppState) => ({
      models: state.models.map((m) => (m.id === id ? { ...m, ...updates } : m)),
    })),
  removeModel: (id: string) =>
    set((state: AppState) => ({
      models: state.models.filter((m) => m.id !== id),
    })),
  setDefaultModel: (id: string) =>
    set((state: AppState) => ({
      models: state.models.map((m) => ({
        ...m,
        isDefault: m.id === id,
        isEnabled: m.id === id ? true : m.isEnabled,
      })),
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

const createAlertRuleActions = (set: Parameters<StateCreator<AppState>>[0]) => ({
  alertRules: [] as AppState["alertRules"],
  setAlertRules: (rules: AppState["alertRules"]) => set({ alertRules: rules }),
  addAlertRule: (rule: AppState["alertRules"][number]) =>
    set((state: AppState) => ({ alertRules: [...state.alertRules, rule] })),
  updateAlertRule: (id: string, updates: Partial<AppState["alertRules"][number]>) =>
    set((state: AppState) => ({
      alertRules: state.alertRules.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    })),
  removeAlertRule: (id: string) =>
    set((state: AppState) => ({
      alertRules: state.alertRules.filter((r) => r.id !== id),
    })),
});

const createSkillActions = (set: Parameters<StateCreator<AppState>>[0]) => ({
  skills: [] as AppState["skills"],
  setSkills: (skills: AppState["skills"]) => set({ skills }),
  addSkill: (skill: AppState["skills"][number]) =>
    set((state: AppState) => ({ skills: [skill, ...state.skills] })),
  updateSkill: (id: string, updates: Partial<AppState["skills"][number]>) =>
    set((state: AppState) => ({
      skills: state.skills.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    })),
  removeSkill: (id: string) =>
    set((state: AppState) => ({
      skills: state.skills.filter((s) => s.id !== id),
    })),
});

const createRunbookActions = (set: Parameters<StateCreator<AppState>>[0]) => ({
  runbooks: [] as AppState["runbooks"],
  setRunbooks: (runbooks: AppState["runbooks"]) => set({ runbooks }),
  addRunbook: (runbook: AppState["runbooks"][number]) =>
    set((state: AppState) => ({ runbooks: [runbook, ...state.runbooks] })),
  updateRunbook: (id: string, updates: Partial<AppState["runbooks"][number]>) =>
    set((state: AppState) => ({
      runbooks: state.runbooks.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    })),
  removeRunbook: (id: string) =>
    set((state: AppState) => ({
      runbooks: state.runbooks.filter((r) => r.id !== id),
    })),
});

const createAgentGroupActions = (set: Parameters<StateCreator<AppState>>[0]) => ({
  agentGroups: [] as AppState["agentGroups"],
  setAgentGroups: (groups: AppState["agentGroups"]) => set({ agentGroups: groups }),
  addAgentGroup: (group: AppState["agentGroups"][number]) =>
    set((state: AppState) => ({ agentGroups: [group, ...state.agentGroups] })),
  updateAgentGroup: (id: string, updates: Partial<AppState["agentGroups"][number]>) =>
    set((state: AppState) => ({
      agentGroups: state.agentGroups.map((g) => (g.id === id ? { ...g, ...updates } : g)),
    })),
  removeAgentGroup: (id: string) =>
    set((state: AppState) => ({
      agentGroups: state.agentGroups.filter((g) => g.id !== id),
    })),
});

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
  ...createTemplateActions(set),
  ...createModelActions(set),
  ...createScheduledJobActions(set),
  ...createAlertRuleActions(set),
  ...createSkillActions(set),
  ...createRunbookActions(set),
  ...createAgentGroupActions(set),
});
