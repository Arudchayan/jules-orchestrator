import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Source } from "../jules-api";
import type { Source } from "../jules-api";
import { hasCycles } from "../workflow-engine.cycle-detector";
import type { Workflow } from "./types";
import { MAX_WORKFLOWS } from "./storage-limits";

export interface AppState {
  theme: "dark" | "light" | "system";
  setTheme: (theme: "dark" | "light" | "system") => void;

  debugMode: boolean;
  setDebugMode: (debugMode: boolean) => void;

  sources: Source[];
  setSources: (sources: Source[]) => void;

  workflows: Workflow[];
  setWorkflows: (workflows: Workflow[]) => void;
  addWorkflow: (workflow: Workflow) => void;
  updateWorkflow: (id: string, workflow: Partial<Workflow>) => void;
  removeWorkflow: (id: string) => void;

  rateLimitRemaining: number | null;
  rateLimitReset: number | null;
  setRateLimit: (remaining: number, reset: number) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: "dark",
      setTheme: (theme) => set({ theme }),
      debugMode: false,
      setDebugMode: (debugMode) => set({ debugMode }),
      sources: [],
      setSources: (sources) => set({ sources }),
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
          let currentWorkflow;
          for (const w of state.workflows) {
            if (w.id === id) {
              currentWorkflow = w;
              break;
            }
          }

          if (currentWorkflow) {
            const updatedWorkflow = { ...currentWorkflow, ...updates };
            if (hasCycles(updatedWorkflow)) {
              throw new Error("Workflow contains infinite loops (cycles) and cannot be saved.");
            }
          }
          return {
            workflows: state.workflows.map((w) => (w.id === id ? { ...w, ...updates } : w)),
          };
        });
      },
      removeWorkflow: (id) =>
        set((state) => ({
          workflows: state.workflows.filter((w) => w.id !== id),
        })),
      rateLimitRemaining: null,
      rateLimitReset: null,
      setRateLimit: (remaining, reset) => set({ rateLimitRemaining: remaining, rateLimitReset: reset }),
    }),
    {
      name: "jules-orchestrator-store",
      partialize: (state) => {
        return {
          theme: state.theme,
          debugMode: state.debugMode,
          workflows: state.workflows.slice(0, MAX_WORKFLOWS),
        };
      },
      version: 4,
      migrate: (persistedState: unknown) => {
        const state = persistedState as Record<string, unknown>;
        const {
          scheduledJobs: _scheduledJobs,
          alertRules: _alertRules,
          skills: _skills,
          runbooks: _runbooks,
          models: _models,
          templates: _templates,
          agentGroups: _agentGroups,
          ...live
        } = state;
        return live;
      },
    },
  ),
);
