import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AppState } from "./app-state-types";
import {
  MAX_WORKFLOWS,
  enqueueDebouncedStorageSizeCheck,
} from "./storage-limits";
import { createSessionsSourcesSlice } from "./slices/slice-sessions-sources";
import { createUiSlice } from "./slices/slice-ui";
import { createWorkflowsSlice } from "./slices/slice-workflows";

export const useAppStore = create<AppState>()(
  persist(
    (...args) => ({
      ...createUiSlice(...args),
      ...createSessionsSourcesSlice(...args),
      ...createWorkflowsSlice(...args),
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
      version: 3,
      migrate: (persistedState: unknown) => persistedState,
    },
  ),
);
