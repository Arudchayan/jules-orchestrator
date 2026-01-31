import { useAppStore, type Workflow, type Template, type ScheduledJob, type AIModel, type CustomSkill } from "./store";

interface BackupData {
    version: number;
    timestamp: string;
    data: {
        workflows: Workflow[];
        templates: Template[];
        skills: CustomSkill[];
        scheduledJobs: ScheduledJob[];
        models: AIModel[];
        theme: "dark" | "light" | "system";
        debugMode: boolean;
    };
}

const BACKUP_VERSION = 1;

export function exportData(): void {
    const state = useAppStore.getState();
    const backup: BackupData = {
        version: BACKUP_VERSION,
        timestamp: new Date().toISOString(),
        data: {
            workflows: state.workflows,
            templates: state.templates,
            skills: state.skills,
            scheduledJobs: state.scheduledJobs,
            models: state.models,
            theme: state.theme,
            debugMode: state.debugMode,
        },
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `jules-backup-${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

export function validateImportData(json: unknown): json is BackupData {
    if (typeof json !== "object" || json === null) return false;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = json as any;

    // Basic structural check
    if (typeof data.version !== "number") return false;
    if (!data.data || typeof data.data !== "object") return false;

    const d = data.data;
    return (
        Array.isArray(d.workflows) &&
        Array.isArray(d.templates) &&
        Array.isArray(d.skills) &&
        Array.isArray(d.scheduledJobs) &&
        Array.isArray(d.models) &&
        (d.theme === "dark" || d.theme === "light" || d.theme === "system") &&
        typeof d.debugMode === "boolean"
    );
}

export function importData(jsonData: string): { success: boolean; message: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateImportData(parsed)) {
            return { success: false, message: "Invalid backup file format or version." };
        }

        const { data } = parsed;
        const store = useAppStore.getState();

        // Batch updates are not strictly necessary with Zustand but good practice if we had a single set state
        // Here we just call the setters sequentially
        store.setWorkflows(data.workflows);
        store.setTemplates(data.templates);
        store.setSkills(data.skills);
        store.setScheduledJobs(data.scheduledJobs);
        store.setModels(data.models);
        store.setTheme(data.theme);
        store.setDebugMode(data.debugMode);

        return { success: true, message: "Data restored successfully." };
    } catch (e) {
        console.error("Import failed:", e);
        return { success: false, message: "Failed to parse backup file." };
    }
}
