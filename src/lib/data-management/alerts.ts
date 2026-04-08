import { useAppStore, type AlertRule } from "../store";
import { logger } from "@/lib/logger";
import { BACKUP_VERSION, type AlertRuleExportData } from "./types";
import { validateAlertRuleImport } from "./validation";
import { downloadJson } from "./download-json";

export function exportAlertRule(rule: AlertRule): void {
    const exportPayload: AlertRuleExportData = {
        version: BACKUP_VERSION,
        type: "alertRule",
        timestamp: new Date().toISOString(),
        data: rule,
    };

    const filename = `alertrule-${rule.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportPayload, filename);
}

export function duplicateAlertRule(rule: AlertRule): { success: boolean; message: string; alertRuleId?: string } {
    try {
        const store = useAppStore.getState();

        const newRuleId = crypto.randomUUID();
        const newConditions = rule.conditions.map(condition => ({
            ...condition,
            id: crypto.randomUUID(),
        }));
        const newEscalations = rule.escalations.map(escalation => ({
            ...escalation,
            id: crypto.randomUUID(),
        }));

        const newRule: AlertRule = {
            ...rule,
            id: newRuleId,
            name: `${rule.name} (Copy)`,
            conditions: newConditions,
            escalations: newEscalations,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        store.addAlertRule(newRule);

        return { success: true, message: "Alert rule duplicated successfully.", alertRuleId: newRule.id };
    } catch (e) {
        logger.error({ err: e }, "Alert rule duplication failed:");
        return { success: false, message: "Failed to duplicate alert rule." };
    }
}

export function importAlertRule(jsonData: string): { success: boolean; message: string; alertRuleId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateAlertRuleImport(parsed)) {
            return { success: false, message: "Invalid alert rule file format." };
        }

        const rule = parsed.data;
        const store = useAppStore.getState();

        const newRuleId = crypto.randomUUID();
        const newConditions = rule.conditions.map(condition => ({
            ...condition,
            id: crypto.randomUUID(),
        }));
        const newEscalations = rule.escalations.map(escalation => ({
            ...escalation,
            id: crypto.randomUUID(),
        }));

        const newRule: AlertRule = {
            ...rule,
            id: newRuleId,
            name: `${rule.name} (Imported)`,
            conditions: newConditions,
            escalations: newEscalations,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        store.addAlertRule(newRule);

        return { success: true, message: "Alert rule imported successfully.", alertRuleId: newRule.id };
    } catch (e) {
        logger.error({ err: e }, "Alert rule import failed:");
        return { success: false, message: "Failed to parse alert rule file." };
    }
}
