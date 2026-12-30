import type { Edge, Node as FlowNode } from "@xyflow/react";
import {
    WORKFLOW_EDITOR_NODE_HEIGHT,
    WORKFLOW_EDITOR_NODE_WIDTH,
    WORKFLOW_START_NODE_ID,
} from "./workflow-editor-constants";

export async function getLayoutedElements(nodes: FlowNode[], edges: Edge[]) {
    if (nodes.length === 0) {
        return { nodes, edges };
    }

    const childrenMap = new Map<string, string[]>();
    const inDegree = new Map<string, number>();

    for (const node of nodes) {
        childrenMap.set(node.id, []);
        inDegree.set(node.id, 0);
    }

    for (const edge of edges) {
        if (childrenMap.has(edge.source)) {
            childrenMap.get(edge.source)!.push(edge.target);
        }
        if (inDegree.has(edge.target)) {
            inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
        }
    }

    const levels = new Map<string, number>();
    const queue: string[] = [];

    if (nodes.some((n) => n.id === WORKFLOW_START_NODE_ID)) {
        queue.push(WORKFLOW_START_NODE_ID);
        levels.set(WORKFLOW_START_NODE_ID, 0);
    }

    for (const node of nodes) {
        if (!levels.has(node.id) && (inDegree.get(node.id) || 0) === 0) {
            queue.push(node.id);
            levels.set(node.id, 0);
        }
    }

    while (queue.length > 0) {
        const current = queue.shift()!;
        const currentLevel = levels.get(current) ?? 0;
        const children = childrenMap.get(current) || [];
        for (const child of children) {
            const nextLevel = currentLevel + 1;
            if (!levels.has(child) || levels.get(child)! < nextLevel) {
                levels.set(child, nextLevel);
                queue.push(child);
            }
        }
    }

    let maxLevel = 0;
    for (const lvl of levels.values()) {
        if (lvl > maxLevel) maxLevel = lvl;
    }
    for (const node of nodes) {
        if (!levels.has(node.id)) {
            maxLevel++;
            levels.set(node.id, maxLevel);
        }
    }

    const levelGroups = new Map<number, FlowNode[]>();
    for (const node of nodes) {
        const lvl = levels.get(node.id) ?? 0;
        if (!levelGroups.has(lvl)) levelGroups.set(lvl, []);
        levelGroups.get(lvl)!.push(node);
    }

    const VERTICAL_GAP = 54;
    const HORIZONTAL_GAP = 36;
    const CENTER_X = 250;

    const layoutedNodes = nodes.map((node) => {
        const lvl = levels.get(node.id) ?? 0;
        const group = levelGroups.get(lvl) || [node];
        const indexInGroup = group.indexOf(node);
        const groupWidth =
            group.length * WORKFLOW_EDITOR_NODE_WIDTH + (group.length - 1) * HORIZONTAL_GAP;
        const startX = CENTER_X - groupWidth / 2;

        const x = startX + indexInGroup * (WORKFLOW_EDITOR_NODE_WIDTH + HORIZONTAL_GAP);
        const y = 40 + lvl * (WORKFLOW_EDITOR_NODE_HEIGHT + VERTICAL_GAP);

        return {
            ...node,
            position: { x, y },
        };
    });

    return { nodes: layoutedNodes, edges };
}
