"use client";

import {
    Background,
    Controls,
    MiniMap,
    Panel,
    ReactFlow,
    type Connection,
    type Edge,
    type EdgeChange,
    type Node as FlowNode,
    type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Plus } from "@/components/icons";
import { Button } from "@/components/ui";

type FlowCanvasProps = {
    nodes: FlowNode[];
    edges: Edge[];
    onNodesChange: (changes: NodeChange[]) => void;
    onEdgesChange: (changes: EdgeChange[]) => void;
    onConnect: (params: Connection) => void;
    onNodeDragStop: (event: React.MouseEvent, node: FlowNode, nodes: FlowNode[]) => void;
    onNodeClick: (event: React.MouseEvent, node: FlowNode) => void;
    onAddStep: () => void;
};

export default function FlowCanvas({
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    onNodeDragStop,
    onNodeClick,
    onAddStep,
}: FlowCanvasProps) {
    return (
        <div className="flex-1 w-full h-full relative">
            <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeDragStop={onNodeDragStop}
                onNodeClick={onNodeClick}
                fitView
                className="bg-slate-950"
            >
                <Background color="#334155" gap={16} />
                <Controls className="bg-slate-800 border-slate-700 fill-slate-300" />
                <MiniMap className="!bg-slate-900 border-slate-700" maskColor="rgb(15 23 42 / 0.5)" nodeColor="#64748b" />
                <Panel position="top-right">
                    <Button size="sm" onClick={onAddStep} variant="secondary" className="min-h-[44px] sm:min-h-0">
                        <Plus className="h-4 w-4 mr-2" /> Add Step
                    </Button>
                </Panel>
            </ReactFlow>
        </div>
    );
}
