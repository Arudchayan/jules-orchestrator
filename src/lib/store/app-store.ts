import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AppState } from "./app-state-types";
import {
  MAX_RUNBOOKS,
  MAX_SKILLS,
  MAX_TEMPLATES,
  MAX_WORKFLOWS,
  enqueueDebouncedStorageSizeCheck,
} from "./storage-limits";
import { createEntityCollectionsSlice } from "./slices/slice-entity-collections";
import { createSessionsSourcesSlice } from "./slices/slice-sessions-sources";
import { createUiSlice } from "./slices/slice-ui";
import { createWorkflowsSlice } from "./slices/slice-workflows";

export const useAppStore = create<AppState>()(
  persist(
    (...args) => ({
      ...createUiSlice(...args),
      ...createSessionsSourcesSlice(...args),
      ...createWorkflowsSlice(...args),
      ...createEntityCollectionsSlice(...args),
    }),
    {
      name: "jules-orchestrator-store",
      partialize: (state) => {
        const limitedState = {
          theme: state.theme,
          debugMode: state.debugMode,
          workflows: state.workflows.slice(0, MAX_WORKFLOWS),
          templates: state.templates.slice(0, MAX_TEMPLATES),
          scheduledJobs: state.scheduledJobs.map((job) => ({
            ...job,
            runHistory: job.runHistory ? job.runHistory.slice(-20) : undefined,
          })),
          models: state.models,
          skills: state.skills.slice(0, MAX_SKILLS),
          runbooks: state.runbooks.slice(0, MAX_RUNBOOKS),
          agentGroups: state.agentGroups,
        };
        enqueueDebouncedStorageSizeCheck(limitedState);
        return limitedState;
      },
      version: 2,
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as Record<string, unknown>;
        if (version < 2) {
          return { ...state };
        }
        return state;
      },
    },
  ),
);
