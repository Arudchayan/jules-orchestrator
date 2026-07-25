export const AUTOMATION_MODULE = "automation" as const;

export interface AutomationSummary {
  id: string;
  name: string;
  enabled: boolean;
}

export * from "./api-helpers";
export * from "./approval-step";
export * from "./migrate-local-workflows";
export * from "./pre-run-estimate";
export * from "./templates";
export * from "./workflow-document";
export * from "./workflow-graph-validator";
export * from "./workflow-run-telemetry";
export * from "./scheduled-worker";
