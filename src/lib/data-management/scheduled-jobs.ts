import { useAppStore, type ScheduledJob } from "../store";
import { logger } from "@/lib/logger";
import { BACKUP_VERSION, type ScheduledJobExportData } from "./types";
import { validateScheduledJobImport } from "./validation";
import { downloadJson } from "./download-json";

export function exportScheduledJob(job: ScheduledJob): void {
    const exportPayload: ScheduledJobExportData = {
        version: BACKUP_VERSION,
        type: "scheduledJob",
        timestamp: new Date().toISOString(),
        data: job,
    };

    const filename = `scheduledjob-${job.id}.json`;
    downloadJson(exportPayload, filename);
}

export function duplicateScheduledJob(job: ScheduledJob): { success: boolean; message: string; jobId?: string } {
    try {
        const store = useAppStore.getState();

        const newJob: ScheduledJob = {
            ...job,
            id: crypto.randomUUID(),
            enabled: false,
            lastRun: undefined,
            nextRun: undefined,
            lastRunStatus: undefined,
            lastRunResult: undefined,
            runHistory: [],
        };

        store.addScheduledJob(newJob);

        return { success: true, message: "Scheduled job duplicated successfully.", jobId: newJob.id };
    } catch (e) {
        logger.error({ err: e }, "Scheduled job duplication failed:");
        return { success: false, message: "Failed to duplicate scheduled job." };
    }
}

export function importScheduledJob(jsonData: string): { success: boolean; message: string; jobId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateScheduledJobImport(parsed)) {
            return { success: false, message: "Invalid scheduled job file format." };
        }

        const job = parsed.data;
        const store = useAppStore.getState();

        const newJob: ScheduledJob = {
            ...job,
            id: crypto.randomUUID(),
            enabled: false,
            lastRun: undefined,
            nextRun: undefined,
            lastRunStatus: undefined,
            lastRunResult: undefined,
            runHistory: [],
        };

        store.addScheduledJob(newJob);

        return { success: true, message: "Scheduled job imported successfully.", jobId: newJob.id };
    } catch (e) {
        logger.error({ err: e }, "Scheduled job import failed:");
        return { success: false, message: "Failed to parse scheduled job file." };
    }
}
