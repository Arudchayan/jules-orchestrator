import { useAppStore, type Template } from "../store";
import { logger } from "@/lib/logger";
import { BACKUP_VERSION, type TemplateExportData } from "./types";
import { validateTemplateImport } from "./validation";
import { downloadJson } from "./download-json";

export function exportTemplate(template: Template): void {
    const exportPayload: TemplateExportData = {
        version: BACKUP_VERSION,
        type: "template",
        timestamp: new Date().toISOString(),
        data: template,
    };

    const filename = `template-${template.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportPayload, filename);
}

export function importTemplate(jsonData: string): { success: boolean; message: string; templateId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateTemplateImport(parsed)) {
            return { success: false, message: "Invalid template file format." };
        }

        const template = parsed.data;
        const store = useAppStore.getState();

        const newTemplate: Template = {
            ...template,
            id: crypto.randomUUID(),
            name: `${template.name} (Imported)`,
        };

        store.addTemplate(newTemplate);

        return { success: true, message: "Template imported successfully.", templateId: newTemplate.id };
    } catch (e) {
        logger.error({ err: e }, "Template import failed:");
        return { success: false, message: "Failed to parse template file." };
    }
}
