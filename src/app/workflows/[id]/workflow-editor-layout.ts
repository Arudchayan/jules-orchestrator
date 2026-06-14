import type { Edge, Node as FlowNode } from "@xyflow/react";
import { WORKFLOW_EDITOR_NODE_HEIGHT, WORKFLOW_EDITOR_NODE_WIDTH } from "./workflow-editor-constants";

export async function getLayoutedElements(nodes: FlowNode[], edges: Edge[]) {
    const dagre = (await import("dagre")).default;
    const dagreGraph = new dagre.graphlib.Graph();
    dagreGraph.setDefaultEdgeLabel(() => ({}));

    dagreGraph.setGraph({ rankdir: "TB" });

    nodes.forEach((node) => {
        dagreGraph.setNode(node.id, { width: WORKFLOW_EDITOR_NODE_WIDTH, height: WORKFLOW_EDITOR_NODE_HEIGHT });
    });

    edges.forEach((edge) => {
        dagreGraph.setEdge(edge.source, edge.target);
    });

    dagre.layout(dagreGraph);

    const layoutedNodes = nodes.map((node) => {
        const nodeWithPosition = dagreGraph.node(node.id);
        return {
            ...node,
            position: {
                x: nodeWithPosition.x - WORKFLOW_EDITOR_NODE_WIDTH / 2,
                y: nodeWithPosition.y - WORKFLOW_EDITOR_NODE_HEIGHT / 2,
            },
        };
    });

    return { nodes: layoutedNodes, edges };
}
