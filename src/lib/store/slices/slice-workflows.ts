import type { StateCreator } from "zustand";
import { hasCycles } from "../../workflow-engine.cycle-detector";
import type { AppState } from "../app-state-types";

type WorkflowsSlice = Pick<
  AppState,
  | "workflows"
  | "setWorkflows"
  | "addWorkflow"
  | "updateWorkflow"
  | "removeWorkflow"
>;

export const createWorkflowsSlice: StateCreator<AppState, [], [], WorkflowsSlice> = (set) => ({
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
});
