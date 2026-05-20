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
  | "hydrateServerCollections"
>;

export const createEntityCollectionsSlice: StateCreator<
  AppState,
  [],
  [],
  EntityCollectionsSlice
> = (set, get) => ({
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
  addAlertRule: (rule) => {
    set((state) => ({ alertRules: [...state.alertRules, rule] }));
    fetch("/api/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rule),
    }).catch((err) => console.error("Failed to sync addAlertRule:", err));
  },
  updateAlertRule: (id, updates) => {
    set((state) => ({
      alertRules: state.alertRules.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    }));
    fetch(`/api/alerts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    }).catch((err) => console.error("Failed to sync updateAlertRule:", err));
  },
  removeAlertRule: (id) => {
    set((state) => ({
      alertRules: state.alertRules.filter((r) => r.id !== id),
    }));
    fetch(`/api/alerts/${id}`, {
      method: "DELETE",
    }).catch((err) => console.error("Failed to sync removeAlertRule:", err));
  },

  skills: [],
  setSkills: (skills) => set({ skills }),
  addSkill: (skill) => {
    set((state) => ({ skills: [skill, ...state.skills] }));
    fetch("/api/skills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(skill),
    }).catch((err) => console.error("Failed to sync addSkill:", err));
  },
  updateSkill: (id, updates) => {
    set((state) => ({
      skills: state.skills.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    }));
    fetch(`/api/skills/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    }).catch((err) => console.error("Failed to sync updateSkill:", err));
  },
  removeSkill: (id) => {
    set((state) => ({
      skills: state.skills.filter((s) => s.id !== id),
    }));
    fetch(`/api/skills/${id}`, {
      method: "DELETE",
    }).catch((err) => console.error("Failed to sync removeSkill:", err));
  },

  runbooks: [],
  setRunbooks: (runbooks) => set({ runbooks }),
  addRunbook: (runbook) => {
    set((state) => ({ runbooks: [runbook, ...state.runbooks] }));
    fetch("/api/runbooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(runbook),
    }).catch((err) => console.error("Failed to sync addRunbook:", err));
  },
  updateRunbook: (id, updates) => {
    set((state) => ({
      runbooks: state.runbooks.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    }));
    fetch(`/api/runbooks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    }).catch((err) => console.error("Failed to sync updateRunbook:", err));
  },
  removeRunbook: (id) => {
    set((state) => ({
      runbooks: state.runbooks.filter((r) => r.id !== id),
    }));
    fetch(`/api/runbooks/${id}`, {
      method: "DELETE",
    }).catch((err) => console.error("Failed to sync removeRunbook:", err));
  },

  agentGroups: [],
  setAgentGroups: (groups) => set({ agentGroups: groups }),
  addAgentGroup: (group) => {
    set((state) => ({ agentGroups: [group, ...state.agentGroups] }));
    fetch("/api/agent-groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(group),
    }).catch((err) => console.error("Failed to sync addAgentGroup:", err));
  },
  updateAgentGroup: (id, updates) => {
    set((state) => ({
      agentGroups: state.agentGroups.map((g) => (g.id === id ? { ...g, ...updates } : g)),
    }));
    fetch(`/api/agent-groups/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    }).catch((err) => console.error("Failed to sync updateAgentGroup:", err));
  },
  removeAgentGroup: (id) => {
    set((state) => ({
      agentGroups: state.agentGroups.filter((g) => g.id !== id),
    }));
    fetch(`/api/agent-groups/${id}`, {
      method: "DELETE",
    }).catch((err) => console.error("Failed to sync removeAgentGroup:", err));
  },

  hydrateServerCollections: async () => {
    try {
      const [runbooksRes, skillsRes, alertsRes, groupsRes] = await Promise.all([
        fetch("/api/runbooks").then((r) => (r.ok ? r.json() : { runbooks: [] })),
        fetch("/api/skills").then((r) => (r.ok ? r.json() : { skills: [] })),
        fetch("/api/alerts").then((r) => (r.ok ? r.json() : { alerts: [] })),
        fetch("/api/agent-groups").then((r) => (r.ok ? r.json() : { agentGroups: [] })),
      ]);

      const serverRunbooks = runbooksRes.runbooks || [];
      const serverSkills = skillsRes.skills || [];
      const serverAlertRules = alertsRes.alerts || [];
      const serverAgentGroups = groupsRes.agentGroups || [];

      const currentLocal = get();

      // One-time optimistic/first-time store migrations:
      // If database contains zero records for a collection, but the client store has pre-existing
      // local items (from previous client-only state), migrate them to the server.
      if (serverRunbooks.length === 0 && currentLocal.runbooks.length > 0) {
        await Promise.all(
          currentLocal.runbooks.map((item) =>
            fetch("/api/runbooks", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(item),
            }).catch((err) => console.error("Failed to migrate runbook:", err))
          )
        );
      }
      if (serverSkills.length === 0 && currentLocal.skills.length > 0) {
        await Promise.all(
          currentLocal.skills.map((item) =>
            fetch("/api/skills", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(item),
            }).catch((err) => console.error("Failed to migrate skill:", err))
          )
        );
      }
      if (serverAlertRules.length === 0 && currentLocal.alertRules.length > 0) {
        await Promise.all(
          currentLocal.alertRules.map((item) =>
            fetch("/api/alerts", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(item),
            }).catch((err) => console.error("Failed to migrate alert rule:", err))
          )
        );
      }
      if (serverAgentGroups.length === 0 && currentLocal.agentGroups.length > 0) {
        await Promise.all(
          currentLocal.agentGroups.map((item) =>
            fetch("/api/agent-groups", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(item),
            }).catch((err) => console.error("Failed to migrate agent group:", err))
          )
        );
      }

      set({
        runbooks: serverRunbooks.length > 0 ? serverRunbooks : currentLocal.runbooks,
        skills: serverSkills.length > 0 ? serverSkills : currentLocal.skills,
        alertRules: serverAlertRules.length > 0 ? serverAlertRules : currentLocal.alertRules,
        agentGroups: serverAgentGroups.length > 0 ? serverAgentGroups : currentLocal.agentGroups,
      });
    } catch (error) {
      console.error("Failed to hydrate server collections:", error);
    }
  },
});
