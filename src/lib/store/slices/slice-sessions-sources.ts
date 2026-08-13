import type { StateCreator } from "zustand";
import type { AppState } from "../app-state-types";

type SourcesSlice = Pick<AppState, "sources" | "setSources">;

export const createSessionsSourcesSlice: StateCreator<AppState, [], [], SourcesSlice> = (set) => ({
  sources: [],
  setSources: (sources) => set({ sources }),
});
