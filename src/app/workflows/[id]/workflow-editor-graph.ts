import type { Edge, Node as FlowNode } from "@xyflow/react";
import type { Workflow } from "@/lib/store";
import { WORKFLOW_START_NODE_ID } from "./workflow-editor-constants";
import { WORKFLOW_START_NODE_STYLE, WORKFLOW_STEP_NODE_STYLE } from "./workflow-editor-node-styles";
import { logger } from "@/lib/client-logger";

export function buildInitialNodesAndEdges(workflow: Workflow): { nodes: FlowNode[]; edges: Edge[] } {
    const initialNodes: FlowNode[] = [
        {
            id: WORKFLOW_START_NODE_ID,
            type: "input",
            data: { label: "Start" },
            position: { x: 250, y: 5 },
            style: WORKFLOW_START_NODE_STYLE,
        },
        ...workflow.steps.map((step) => ({
            id: step.id,
            data: {
                label: step.name || step.type,
                stepType: step.type,
                step,
            },
            position: { x: 0, y: 0 },
            style: WORKFLOW_STEP_NODE_STYLE,
        })),
    ];

    const initialEdges: Edge[] = [];

    workflow.steps.forEach((step) => {
        if (step.nextStepId) {
            initialEdges.push({
                id: `${step.id}-${step.nextStepId}`,
                source: step.id,
                target: step.nextStepId,
                type: "smoothstep",
                markerEnd: { type: "arrowclosed" as const },
            });
        }
        if (step.conditionTrueStepId) {
            initialEdges.push({
                id: `${step.id}-true-${step.conditionTrueStepId}`,
                source: step.id,
                target: step.conditionTrueStepId,
                label: "True",
                type: "smoothstep",
                markerEnd: { type: "arrowclosed" as const },
                style: { stroke: "hsl(var(--primary))" },
            });
        }
        if (step.conditionFalseStepId) {
            initialEdges.push({
                id: `${step.id}-false-${step.conditionFalseStepId}`,
                source: step.id,
                target: step.conditionFalseStepId,
                label: "False",
                type: "smoothstep",
                markerEnd: { type: "arrowclosed" as const },
                style: { stroke: "hsl(var(--destructive))" },
            });
        }
    });

    return { nodes: initialNodes, edges: initialEdges };
}

/**
 * Merges saved positions from `layoutJson` into `nodes` (mutates positions).
 * @returns true when at least one node matched — caller should skip auto-layout.
 */
export function mergeSavedLayoutIntoNodes(nodes: FlowNode[], layoutJson?: string): boolean {
    if (!layoutJson) return false;

    try {
        const savedLayout = JSON.parse(layoutJson) as { nodes?: FlowNode[] };
        if (!savedLayout.nodes || !Array.isArray(savedLayout.nodes)) return false;

        const savedNodes = savedLayout.nodes;
        const savedNodeMap = new Map<string, FlowNode>(savedNodes.map((n) => [n.id, n]));

        let matchCount = 0;
        nodes.forEach((node) => {
            const saved = savedNodeMap.get(node.id);
            if (saved) {
                node.position = saved.position;
                matchCount++;
            }
        });

        return matchCount > 0;
    } catch (e) {
        logger.error({ err: e }, "Failed to parse layoutJson");
        return false;
    }
}
