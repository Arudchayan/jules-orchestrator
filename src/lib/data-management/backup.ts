import { useAppStore } from "../store";
import { logger } from "@/lib/logger";
import { BACKUP_VERSION, type BackupData } from "./types";
import { validateImportData } from "./validation";
import { downloadJson } from "./download-json";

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
            agentGroups: state.agentGroups,
            theme: state.theme,
            debugMode: state.debugMode,
        },
    };

    downloadJson(backup, `jules-backup-${new Date().toISOString().substring(0, 10)}.json`);
}

export function importData(jsonData: string): { success: boolean; message: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateImportData(parsed)) {
            return { success: false, message: "Invalid backup file format or version." };
        }

        const { data } = parsed;
        const store = useAppStore.getState();

        store.setWorkflows(data.workflows);
        store.setTemplates(data.templates);
        store.setSkills(data.skills);
        store.setScheduledJobs(data.scheduledJobs);
        store.setModels(data.models);
        if (store.setAgentGroups) if (store.setAgentGroups) store.setAgentGroups(data.agentGroups || []);
        store.setTheme(data.theme);
        store.setDebugMode(data.debugMode);

        return { success: true, message: "Data restored successfully." };
    } catch (e) {
        logger.error({ err: e }, "Import failed:");
        return { success: false, message: "Failed to parse backup file." };
    }
}
