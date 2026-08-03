import type { Session, Source } from "../jules-api";
import type { Workflow, WorkflowStep } from "./types";

export interface WorkflowRunResult {
  sessionIds: string[];
  skippedSteps: { id: string; type: WorkflowStep["type"]; reason: string }[];
  notifications?: string[];
}

export interface AppState {
  theme: "dark" | "light" | "system";
  setTheme: (theme: "dark" | "light" | "system") => void;

  debugMode: boolean;
  setDebugMode: (debugMode: boolean) => void;

  sessions: Session[];
  setSessions: (sessions: Session[]) => void;
  addSession: (session: Session) => void;
  updateSession: (id: string, session: Partial<Session>) => void;
  removeSession: (id: string) => void;

  sources: Source[];
  setSources: (sources: Source[]) => void;

  workflows: Workflow[];
  setWorkflows: (workflows: Workflow[]) => void;
  addWorkflow: (workflow: Workflow) => void;
  updateWorkflow: (id: string, workflow: Partial<Workflow>) => void;
  removeWorkflow: (id: string) => void;
  runWorkflow: (id: string) => Promise<WorkflowRunResult>;

  rateLimitRemaining: number | null;
  rateLimitReset: number | null;
  setRateLimit: (remaining: number, reset: number) => void;
}
