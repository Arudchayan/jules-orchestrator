import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AppState } from "./app-state-types";
import {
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
        };
        enqueueDebouncedStorageSizeCheck(limitedState);
        return limitedState;
      },
      version: 4,
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as Record<string, unknown>;
        // Drop dead domains (scheduledJobs, alertRules, skills, runbooks, models) so
        // old localStorage keys never resurrect. All live fields are preserved.
        const {
          scheduledJobs: _scheduledJobs,
          alertRules: _alertRules,
          skills: _skills,
          runbooks: _runbooks,
          models: _models,
          ...live
        } = state;
        if (version < 3) {
          return {
            ...live,
            templates: [],
            agentGroups: [],
          };
        }
        return live;
      },
    },
  ),
);
