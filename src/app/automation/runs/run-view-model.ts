import {
  serializeWorkflowRun,
  type WorkflowRunRow,
} from "@/modules/automation";

import { extractRunErrors, extractRunLinks, type RunInspectionLink } from "./run-inspection";

export type StepExecutionSummary = {
  id: string;
  stepId: string;
  status: string;
  startedAt: Date;
  completedAt: Date | null;
  output: string | null;
  error: string | null;
  attemptNumber: number;
  step: {
    id: string;
    type: string;
    name: string | null;
    order: number;
  };
};

export type SessionSummary = {
  id: string;
  julesSessionId: string;
  title: string | null;
  state: string;
  prUrl: string | null;
};

export type WorkflowRunWithDetails = WorkflowRunRow & {
  steps: StepExecutionSummary[];
  sessions: SessionSummary[];
};

export type SerializedRunWithDetails = ReturnType<typeof serializeWorkflowRun> & {
  steps: Array<
    Omit<StepExecutionSummary, "startedAt" | "completedAt"> & {
      startedAt: string;
      completedAt: string | null;
    }
  >;
  sessions: SessionSummary[];
  errors: string[];
  links: RunInspectionLink[];
};

export function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "completed" || status === "success") return "default";
  if (status === "failed") return "destructive";
  if (status === "cancelled" || status === "skipped") return "outline";
  if (status === "paused" || status === "waiting_approval") return "outline";
  return "secondary";
}

export function formatDate(value: string | null): string {
  if (!value) return "Not completed";
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function serializeRunWithDetails(run: WorkflowRunWithDetails): SerializedRunWithDetails {
  const serializedRun = serializeWorkflowRun(run);
  const steps = run.steps.map((step) => ({
    ...step,
    startedAt: step.startedAt.toISOString(),
    completedAt: step.completedAt?.toISOString() ?? null,
  }));
  const inspectionInput = {
    error: run.error,
    context: serializedRun.context,
    sessions: run.sessions,
    steps: run.steps,
  };

  return {
    ...serializedRun,
    steps,
    sessions: run.sessions,
    errors: extractRunErrors(inspectionInput),
    links: extractRunLinks(inspectionInput),
  };
}
