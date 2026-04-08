import { useAppStore, type Runbook } from "../store";
import { logger } from "@/lib/logger";
import { BACKUP_VERSION, type RunbookExportData } from "./types";
import { validateRunbookImport } from "./validation";
import { downloadJson } from "./download-json";

export function exportRunbook(runbook: Runbook): void {
    const exportPayload: RunbookExportData = {
        version: BACKUP_VERSION,
        type: "runbook",
        timestamp: new Date().toISOString(),
        data: runbook,
    };

    const filename = `runbook-${runbook.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportPayload, filename);
}

export function duplicateRunbook(runbook: Runbook): { success: boolean; message: string; runbookId?: string } {
    try {
        const store = useAppStore.getState();

        const newRunbookId = crypto.randomUUID();
        const newSteps = runbook.steps.map(step => ({
            ...step,
            id: crypto.randomUUID(),
        }));

        const newRunbook: Runbook = {
            ...runbook,
            id: newRunbookId,
            name: `${runbook.name} (Copy)`,
            steps: newSteps,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        store.addRunbook(newRunbook);

        return { success: true, message: "Runbook duplicated successfully.", runbookId: newRunbook.id };
    } catch (e) {
        logger.error({ err: e }, "Runbook duplication failed:");
        return { success: false, message: "Failed to duplicate runbook." };
    }
}

export function importRunbook(jsonData: string): { success: boolean; message: string; runbookId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateRunbookImport(parsed)) {
            return { success: false, message: "Invalid runbook file format." };
        }

        const runbook = parsed.data;
        const store = useAppStore.getState();

        const newRunbookId = crypto.randomUUID();
        const newSteps = runbook.steps.map(step => ({
            ...step,
            id: crypto.randomUUID(),
        }));

        const newRunbook: Runbook = {
            ...runbook,
            id: newRunbookId,
            name: `${runbook.name} (Imported)`,
            steps: newSteps,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        store.addRunbook(newRunbook);

        return { success: true, message: "Runbook imported successfully.", runbookId: newRunbook.id };
    } catch (e) {
        logger.error({ err: e }, "Runbook import failed:");
        return { success: false, message: "Failed to parse runbook file." };
    }
}
