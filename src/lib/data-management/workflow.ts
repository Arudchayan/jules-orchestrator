import { useAppStore, type Workflow } from "../store";
import { logger } from "@/lib/logger";
import { WORKFLOW_EXPORT_VERSION, type WorkflowExportData } from "./types";
import { validateWorkflowImport } from "./validation";
import { downloadJson } from "./download-json";

interface LayoutNode {
  id: string;
  data?: { step?: { id: string } };
}

interface LayoutEdge {
  id: string;
  source: string;
  target: string;
}

export function exportWorkflow(workflow: Workflow): void {
    const exportPayload: WorkflowExportData = {
        version: WORKFLOW_EXPORT_VERSION,
        type: "workflow",
        timestamp: new Date().toISOString(),
        data: workflow,
    };

    const filename = `workflow-${workflow.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    downloadJson(exportPayload, filename);
}

function isImportableWorkflow(value: unknown): value is Workflow {
    return (
        typeof value === "object" &&
        value !== null &&
        typeof (value as Workflow).name === "string" &&
        Array.isArray((value as Workflow).steps)
    );
}

/**
 * Creates a clone of a workflow with regenerated IDs for the workflow and all steps.
 */
export function createWorkflowClone(workflow: Workflow, suffix: string): Workflow {
    const newWorkflowId = crypto.randomUUID();

    const stepIdMap = new Map<string, string>(
        workflow.steps.map(step => [step.id, crypto.randomUUID()])
    );

    const newSteps = workflow.steps.map(step => {
        const newId = stepIdMap.get(step.id)!;

        return {
            ...step,
            id: newId,
            nextStepId: step.nextStepId ? stepIdMap.get(step.nextStepId) || step.nextStepId : undefined,
            conditionTrueStepId: step.conditionTrueStepId
                ? stepIdMap.get(step.conditionTrueStepId) || step.conditionTrueStepId
                : undefined,
            conditionFalseStepId: step.conditionFalseStepId
                ? stepIdMap.get(step.conditionFalseStepId) || step.conditionFalseStepId
                : undefined,
        };
    });

    let newLayoutJson = workflow.layoutJson;
    if (workflow.layoutJson) {
        try {
            const layout = JSON.parse(workflow.layoutJson);
            if (layout.nodes && Array.isArray(layout.nodes)) {
                layout.nodes.forEach((node: LayoutNode) => {
                    if (node.id !== "start") {
                        node.id = stepIdMap.get(node.id) || node.id;
                        if (node.data && node.data.step && node.data.step.id) {
                            node.data.step.id = stepIdMap.get(node.data.step.id) || node.data.step.id;
                        }
                    }
                });
            }
            if (layout.edges && Array.isArray(layout.edges)) {
                layout.edges.forEach((edge: LayoutEdge) => {
                    edge.id = crypto.randomUUID();
                    if (edge.source !== "start") {
                        edge.source = stepIdMap.get(edge.source) || edge.source;
                    }
                    if (edge.target !== "start") {
                        edge.target = stepIdMap.get(edge.target) || edge.target;
                    }
                });
            }
            newLayoutJson = JSON.stringify(layout);
        } catch (e) {
            logger.error({ err: e }, "Failed to clone layoutJson");
        }
    }

    return {
        ...workflow,
        id: newWorkflowId,
        name: `${workflow.name}${suffix}`,
        steps: newSteps,
        layoutJson: newLayoutJson,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };
}

export function importWorkflowsFromArray(
    parsed: unknown[],
    suffix = " (Imported)",
): { success: boolean; message: string; workflows: Workflow[] } {
    const workflows = parsed
        .filter(isImportableWorkflow)
        .map((workflow) => createWorkflowClone(workflow, suffix));

    if (workflows.length === 0) {
        return { success: false, message: "No valid workflows found in array.", workflows: [] };
    }

    return {
        success: true,
        message: `Imported ${workflows.length} workflow${workflows.length === 1 ? "" : "s"}`,
        workflows,
    };
}

export function importWorkflow(jsonData: string): { success: boolean; message: string; workflowId?: string } {
    try {
        const parsed = JSON.parse(jsonData);

        if (!validateWorkflowImport(parsed)) {
            return { success: false, message: "Invalid workflow file format." };
        }

        const workflow = parsed.data;
        const store = useAppStore.getState();

        const newWorkflow = createWorkflowClone(workflow, " (Imported)");
        store.addWorkflow(newWorkflow);

        return { success: true, message: "Workflow imported successfully.", workflowId: newWorkflow.id };
    } catch (e) {
        logger.error({ err: e }, "Workflow import failed:");
        return { success: false, message: "Failed to parse workflow file." };
    }
}

export function duplicateWorkflow(workflow: Workflow): { success: boolean; message: string; workflowId?: string } {
    try {
        const store = useAppStore.getState();
        const newWorkflow = createWorkflowClone(workflow, " (Copy)");
        store.addWorkflow(newWorkflow);

        return { success: true, message: "Workflow duplicated successfully.", workflowId: newWorkflow.id };
    } catch (e) {
        logger.error({ err: e }, "Workflow duplication failed:");
        return { success: false, message: "Failed to duplicate workflow." };
    }
}
