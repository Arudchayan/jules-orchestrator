import type { Workflow } from "../store";

/** Full-app backup written from Settings. */
export const BACKUP_VERSION = 2;

/** Single-workflow JSON files use schema version 1 (unchanged). */
export const WORKFLOW_EXPORT_VERSION = 1;

export interface BackupData {
  version: typeof BACKUP_VERSION;
  timestamp: string;
  data: {
    workflows: Workflow[];
    theme: "dark" | "light" | "system";
    debugMode: boolean;
  };
}

export interface WorkflowExportData {
  version: typeof WORKFLOW_EXPORT_VERSION;
  type: "workflow";
  timestamp: string;
  data: Workflow;
}
