import { logger } from "@/lib/logger";
import { validateImportData } from "./validation";
import { importData } from "./backup";
import { importWorkflow } from "./workflow";
import { importRunbook } from "./runbooks";
import { importSkill } from "./skills";
import { importAlertRule } from "./alerts";
import { importTemplate } from "./templates";
import { importModel } from "./models";
import { importScheduledJob } from "./scheduled-jobs";
import { importIncident } from "./incidents";
import { importAgentGroup } from "./agent-groups";

// eslint-disable-next-line complexity
export function autoDetectAndImport(jsonData: string): { success: boolean; message: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (parsed && typeof parsed === "object") {
            if ("type" in parsed && typeof parsed.type === "string") {
                switch (parsed.type) {
                    case "workflow":
                        return importWorkflow(jsonData);
                    case "runbook":
                        return importRunbook(jsonData);
                    case "skill":
                        return importSkill(jsonData);
                    case "alertRule":
                        return importAlertRule(jsonData);
                    case "template":
                        return importTemplate(jsonData);
                    case "model":
                        return importModel(jsonData);
                    case "scheduledJob":
                        return importScheduledJob(jsonData);
                    case "incident":
                        return importIncident(jsonData);
                    case "agentGroup":
                        importAgentGroup(parsed);
                        return { success: true, message: "Agent group imported successfully." };
                    default:
                        return { success: false, message: `Unsupported import type: ${parsed.type}` };
                }
            }

            if (validateImportData(parsed)) {
                return importData(jsonData);
            }
        }

        return { success: false, message: "Invalid import file format." };
    } catch (e) {
        logger.error({ err: e }, "Auto detect import failed:");
        return { success: false, message: "Failed to parse file as JSON." };
    }
}
