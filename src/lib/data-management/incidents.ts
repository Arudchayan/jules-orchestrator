import { logger } from "@/lib/logger";
import { BACKUP_VERSION, type IncidentExportData } from "./types";
import { validateIncidentImport } from "./validation";
import { downloadJson } from "./download-json";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function exportIncident(incident: any): void {
    const exportPayload: IncidentExportData = {
        version: BACKUP_VERSION,
        type: "incident",
        timestamp: new Date().toISOString(),
        data: incident,
    };

    const filename = `incident-${incident.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportPayload, filename);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function importIncident(jsonData: string): { success: boolean; message: string; incidentData?: any } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateIncidentImport(parsed)) {
            return { success: false, message: "Invalid incident file format." };
        }

        const incident = parsed.data;
        return { success: true, message: "Incident parsed successfully.", incidentData: incident };
    } catch (e) {
        logger.error({ err: e }, "Incident import failed:");
        return { success: false, message: "Failed to parse incident file." };
    }
}
