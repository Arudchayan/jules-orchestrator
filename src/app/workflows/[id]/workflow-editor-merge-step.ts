import type { Node as FlowNode } from "@xyflow/react";
import type { WorkflowStep } from "@/lib/store";
import { WORKFLOW_STEP_NODE_STYLE } from "./workflow-editor-node-styles";

export function mergeStepEditorIntoNodes(
    nds: FlowNode[],
    selectedNodeId: string,
    tempStepData: Partial<WorkflowStep>,
): FlowNode[] {
    const updatedStepType = (tempStepData.type as WorkflowStep["type"]) || "session";
    const updatedNodeLabel = tempStepData.name || updatedStepType;

    let nodeUpdated = false;
    const newNodes = nds.map((node) => {
        if (node.id === selectedNodeId) {
            nodeUpdated = true;
            return {
                ...node,
                data: {
                    ...node.data,
                    label: updatedNodeLabel,
                    stepType: updatedStepType,
                    step: { ...(node.data.step as object), ...tempStepData },
                },
            };
        }
        return node;
    });

    if (!nodeUpdated) {
        newNodes.push({
            id: selectedNodeId,
            position: { x: 100, y: 100 },
            data: {
                label: updatedNodeLabel,
                stepType: updatedStepType,
                step: tempStepData,
            },
            style: { ...WORKFLOW_STEP_NODE_STYLE },
        });
    }

    return newNodes;
}
