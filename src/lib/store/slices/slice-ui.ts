import type { StateCreator } from "zustand";
import type { AppState } from "../app-state-types";

type UiSlice = Pick<
  AppState,
  | "theme"
  | "setTheme"
  | "debugMode"
  | "setDebugMode"
  | "rateLimitRemaining"
  | "rateLimitReset"
  | "setRateLimit"
>;

export const createUiSlice: StateCreator<AppState, [], [], UiSlice> = (set) => ({
  theme: "dark",
  setTheme: (theme) => set({ theme }),
  debugMode: false,
  setDebugMode: (debugMode) => set({ debugMode }),
  rateLimitRemaining: null,
  rateLimitReset: null,
  setRateLimit: (remaining, reset) => set({ rateLimitRemaining: remaining, rateLimitReset: reset }),
});
