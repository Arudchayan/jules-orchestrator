import type { StateCreator } from "zustand";
import type { AppState } from "../app-state-types";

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
  ...createAgentGroupActions(set),
});
