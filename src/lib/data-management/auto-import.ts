import { logger } from "@/lib/client-logger";
import { validateImportData } from "./validation";
import { importData } from "./backup";
import { importWorkflow } from "./workflow";

export function autoDetectAndImport(jsonData: string): { success: boolean; message: string } {
  try {
    const parsed = JSON.parse(jsonData) as unknown;

    if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      if ("type" in obj && typeof obj.type === "string") {
        if (obj.type === "workflow") {
          return importWorkflow(jsonData);
        }
        return { success: false, message: `Unsupported import type: ${String(obj.type)}` };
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
