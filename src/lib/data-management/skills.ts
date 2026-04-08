import { useAppStore, type CustomSkill } from "../store";
import { logger } from "@/lib/logger";
import { BACKUP_VERSION, type SkillExportData } from "./types";
import { validateSkillImport } from "./validation";
import { downloadJson } from "./download-json";

export function exportSkill(skill: CustomSkill): void {
    const exportPayload: SkillExportData = {
        version: BACKUP_VERSION,
        type: "skill",
        timestamp: new Date().toISOString(),
        data: skill,
    };

    const filename = `skill-${skill.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportPayload, filename);
}

export function importSkill(jsonData: string): { success: boolean; message: string; skillId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateSkillImport(parsed)) {
            return { success: false, message: "Invalid skill file format." };
        }

        const skill = parsed.data;
        const store = useAppStore.getState();

        const newSkill: CustomSkill = {
            ...skill,
            id: crypto.randomUUID(),
            name: `${skill.name} (Imported)`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        store.addSkill(newSkill);

        return { success: true, message: "Skill imported successfully.", skillId: newSkill.id };
    } catch (e) {
        logger.error({ err: e }, "Skill import failed:");
        return { success: false, message: "Failed to parse skill file." };
    }
}
