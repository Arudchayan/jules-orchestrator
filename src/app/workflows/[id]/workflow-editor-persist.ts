import type { Edge, Node as FlowNode } from "@xyflow/react";
import type { WorkflowStep } from "@/lib/store";
import { WORKFLOW_START_NODE_ID } from "./workflow-editor-constants";

export function graphToWorkflowSteps(nodes: FlowNode[], edges: Edge[]): WorkflowStep[] {
    const edgeMap = new Map<
        string,
        { nextStepId?: string; conditionTrueStepId?: string; conditionFalseStepId?: string }
    >();
    for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        let current = edgeMap.get(e.source);
        if (!current) {
            current = {};
            edgeMap.set(e.source, current);
        }
        if (!e.label) current.nextStepId = e.target;
        else if (e.label === "True") current.conditionTrueStepId = e.target;
        else if (e.label === "False") current.conditionFalseStepId = e.target;
    }

    const newSteps: WorkflowStep[] = nodes
        .filter((n) => n.id !== WORKFLOW_START_NODE_ID)
        .map((node) => {
            const stepData = node.data.step as Partial<WorkflowStep> | undefined;
            const edgeInfo = edgeMap.get(node.id) || {};

            return {
                id: node.id,
                type: (node.data.stepType as WorkflowStep["type"]) || "create_session",
                name: (node.data.label as string) || "New Step",
                config: stepData?.config || {},
                nextStepId: edgeInfo.nextStepId,
                conditionTrueStepId: edgeInfo.conditionTrueStepId,
                conditionFalseStepId: edgeInfo.conditionFalseStepId,
            };
        });

    let startEdge;
    for (const e of edges) {
        if (e.source === WORKFLOW_START_NODE_ID) {
            startEdge = e;
            break;
        }
    }

    if (startEdge) {
        const firstNodeId = startEdge.target;
        let firstStepIndex = -1;
        for (let i = 0; i < newSteps.length; i++) {
            if (newSteps[i].id === firstNodeId) {
                firstStepIndex = i;
                break;
            }
        }

        if (firstStepIndex > 0) {
            const [firstStep] = newSteps.splice(firstStepIndex, 1);
            newSteps.unshift(firstStep);
        }
    }

    return newSteps;
}

export function buildLayoutJson(nodes: FlowNode[], edges: Edge[]): string {
    return JSON.stringify({ nodes, edges });
}
