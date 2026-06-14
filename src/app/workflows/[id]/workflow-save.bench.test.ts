import { describe, bench } from 'vitest';

// Mock types
type FlowNodeData = { stepType: string; label: string; step?: { config?: Record<string, unknown> } };
type FlowNode = { id: string; data: FlowNodeData };
type Edge = { source: string; target: string; label?: string };
type WorkflowStep = {
    id: string;
    type: string;
    name: string;
    config: Record<string, unknown>;
    nextStepId?: string;
    conditionTrueStepId?: string;
    conditionFalseStepId?: string;
};

// Generate large graph
const numNodes = 1000;
const nodes: FlowNode[] = [];
const edges: Edge[] = [];

for (let i = 0; i < numNodes; i++) {
    nodes.push({ id: `node_${i}`, data: { stepType: 'session', label: `Node ${i}`, step: { config: {} } } });
    if (i < numNodes - 1) {
        // next step
        edges.push({ source: `node_${i}`, target: `node_${i+1}` });
        if (i % 2 === 0) {
            edges.push({ source: `node_${i}`, target: `node_${i+2}`, label: 'True' });
            edges.push({ source: `node_${i}`, target: `node_${i+3}`, label: 'False' });
        }
    }
}

describe('Workflow Save Edge Finding', () => {
    bench('baseline', () => {
        const _newSteps: WorkflowStep[] = nodes
            .filter(n => n.id !== 'start')
            .map((node) => {
                const stepData = node.data.step as Partial<WorkflowStep> | undefined;
                const outEdges = edges.filter(e => e.source === node.id);

                const nextStepId = outEdges.find(e => !e.label)?.target;
                const conditionTrueStepId = outEdges.find(e => e.label === 'True')?.target;
                const conditionFalseStepId = outEdges.find(e => e.label === 'False')?.target;

                return {
                    id: node.id,
                    type: node.data.stepType || 'session',
                    name: node.data.label || 'New Step',
                    config: stepData?.config || {},
                    nextStepId: nextStepId,
                    conditionTrueStepId: conditionTrueStepId,
                    conditionFalseStepId: conditionFalseStepId
                };
            });
    });

    bench('optimized', () => {
        const edgeMap = new Map<string, { nextStepId?: string, conditionTrueStepId?: string, conditionFalseStepId?: string }>();
        for (let i = 0; i < edges.length; i++) {
            const e = edges[i];
            let current = edgeMap.get(e.source);
            if (!current) {
                current = {};
                edgeMap.set(e.source, current);
            }
            if (!e.label) current.nextStepId = e.target;
            else if (e.label === 'True') current.conditionTrueStepId = e.target;
            else if (e.label === 'False') current.conditionFalseStepId = e.target;
        }

        const _newSteps: WorkflowStep[] = nodes
            .filter(n => n.id !== 'start')
            .map((node) => {
                const stepData = node.data.step as Partial<WorkflowStep> | undefined;
                const edgeInfo = edgeMap.get(node.id) || {};

                return {
                    id: node.id,
                    type: node.data.stepType || 'session',
                    name: node.data.label || 'New Step',
                    config: stepData?.config || {},
                    nextStepId: edgeInfo.nextStepId,
                    conditionTrueStepId: edgeInfo.conditionTrueStepId,
                    conditionFalseStepId: edgeInfo.conditionFalseStepId
                };
            });
    });
});
