import type { StateCreator } from "zustand";
import type { AppState } from "../app-state-types";

type SessionsSourcesSlice = Pick<
  AppState,
  | "sessions"
  | "setSessions"
  | "addSession"
  | "updateSession"
  | "removeSession"
  | "sources"
  | "setSources"
>;

export const createSessionsSourcesSlice: StateCreator<AppState, [], [], SessionsSourcesSlice> = (
  set,
) => ({
  sessions: [],
  setSessions: (sessions) => set({ sessions }),
  addSession: (session) => set((state) => ({ sessions: [session, ...state.sessions] })),
  updateSession: (id, updates) =>
    set((state) => ({
      sessions: state.sessions.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    })),
  removeSession: (id) =>
    set((state) => ({
      sessions: state.sessions.filter((s) => s.id !== id),
    })),
  sources: [],
  setSources: (sources) => set({ sources }),
});
