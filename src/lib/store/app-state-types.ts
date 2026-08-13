import type { Source } from "../jules-api";
import type { Workflow } from "./types";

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
