import { useAppStore, type AIModel } from "../store";
import { logger } from "@/lib/logger";
import { BACKUP_VERSION, type AIModelExportData } from "./types";
import { validateModelImport } from "./validation";
import { downloadJson } from "./download-json";

export function exportModel(model: AIModel): void {
    const exportPayload: AIModelExportData = {
        version: BACKUP_VERSION,
        type: "model",
        timestamp: new Date().toISOString(),
        data: model,
    };

    const filename = `model-${model.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportPayload, filename);
}

export function importModel(jsonData: string): { success: boolean; message: string; modelId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateModelImport(parsed)) {
            return { success: false, message: "Invalid model file format." };
        }

        const model = parsed.data;
        const store = useAppStore.getState();

        const newModel: AIModel = {
            ...model,
            id: crypto.randomUUID(),
            name: `${model.name} (Imported)`,
            isDefault: false,
        };

        store.addModel(newModel);

        return { success: true, message: "Model imported successfully.", modelId: newModel.id };
    } catch (e) {
        logger.error({ err: e }, "Model import failed:");
        return { success: false, message: "Failed to parse model file." };
    }
}

export function duplicateModel(model: AIModel): { success: boolean; message: string; modelId?: string } {
    try {
        const store = useAppStore.getState();

        const newModel: AIModel = {
            ...model,
            id: crypto.randomUUID(),
            name: `${model.name} (Copy)`,
            isDefault: false,
        };

        store.addModel(newModel);

        return { success: true, message: "Model duplicated successfully.", modelId: newModel.id };
    } catch (e) {
        logger.error({ err: e }, "Model duplication failed:");
        return { success: false, message: "Failed to duplicate model." };
    }
}
