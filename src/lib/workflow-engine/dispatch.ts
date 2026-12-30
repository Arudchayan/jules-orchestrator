import { logger } from "@/lib/logger";
import { executeWorkflowRun } from "./run-workflow";

export function dispatchWorkflowRun(
  runId: string,
  failureMessage = "Failed to execute automation workflow run",
): void {
  void executeWorkflowRun(runId).catch((error) => {
    logger.error({ err: error, runId }, failureMessage);
  });
}
