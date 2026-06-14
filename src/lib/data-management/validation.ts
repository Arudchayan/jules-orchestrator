import type { BackupData, WorkflowExportData } from "./types";
import { BACKUP_VERSION, WORKFLOW_EXPORT_VERSION } from "./types";

function isTheme(v: unknown): v is BackupData["data"]["theme"] {
  return v === "dark" || v === "light" || v === "system";
}

/** Accepts current backups (v2) or legacy v1 backups that included extra arrays (only core fields are restored). */
export function validateImportData(json: unknown): json is BackupData {
  if (typeof json !== "object" || json === null) return false;
  const root = json as Record<string, unknown>;
  if (typeof root.version !== "number" || !root.data || typeof root.data !== "object") return false;
  const d = root.data as Record<string, unknown>;
  if (!Array.isArray(d.workflows) || !isTheme(d.theme) || typeof d.debugMode !== "boolean") {
    return false;
  }
  if (root.version === BACKUP_VERSION) {
    return true;
  }
  // Legacy v1 full backup (extra arrays ignored on import)
  if (root.version === 1) {
    return (
      Array.isArray(d.templates) &&
      Array.isArray(d.skills) &&
      Array.isArray(d.scheduledJobs) &&
      Array.isArray(d.models) &&
      (!("agentGroups" in d) || Array.isArray(d.agentGroups))
    );
  }
  return false;
}

export function validateWorkflowImport(json: unknown): json is WorkflowExportData {
  if (typeof json !== "object" || json === null) return false;
  const data = json as Record<string, unknown>;

  return (
    data.version === WORKFLOW_EXPORT_VERSION &&
    data.type === "workflow" &&
    typeof data.data === "object" &&
    data.data !== null &&
    typeof (data.data as Record<string, unknown>).id === "string" &&
    typeof (data.data as Record<string, unknown>).name === "string" &&
    Array.isArray((data.data as Record<string, unknown>).steps)
  );
}
