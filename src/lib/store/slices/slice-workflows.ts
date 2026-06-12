import type { StateCreator } from "zustand";
import { hasCycles } from "../../workflow-engine.cycle-detector";
import { workflowTopologyUnchanged } from "../../workflow-topology";
import type { AppState } from "../app-state-types";
import { executeRunWorkflow } from "../execute-run-workflow";

type WorkflowsSlice = Pick<
  AppState,
  | "workflows"
  | "setWorkflows"
  | "addWorkflow"
  | "updateWorkflow"
  | "removeWorkflow"
  | "runWorkflow"
>;

export const createWorkflowsSlice: StateCreator<AppState, [], [], WorkflowsSlice> = (set, get) => ({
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

      if (currentWorkflow && !workflowTopologyUnchanged(currentWorkflow, updates)) {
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
  runWorkflow: async (workflowId) =>
    executeRunWorkflow(
      { workflows: get().workflows, sources: get().sources },
      workflowId,
    ),
});
