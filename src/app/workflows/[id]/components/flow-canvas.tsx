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
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

type FlowCanvasProps = {
    nodes: FlowNode[];
    edges: Edge[];
    onNodesChange: (changes: NodeChange[]) => void;
    onEdgesChange: (changes: EdgeChange[]) => void;
    onConnect: (params: Connection) => void;
    onNodeDragStop: (event: React.MouseEvent | MouseEvent | TouchEvent, node: FlowNode, nodes: FlowNode[]) => void;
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
                className="bg-background"
            >
                <Background color="hsl(var(--muted-foreground))" gap={16} />
                <Controls className="bg-card border-border fill-muted-foreground" />
                <MiniMap className="!bg-muted border-border" maskColor="hsl(var(--background) / 0.5)" nodeColor="hsl(var(--muted-foreground))" />
                <Panel position="top-right">
                    <Button size="sm" onClick={onAddStep} variant="secondary" className="min-h-[44px] sm:min-h-0">
                        <Plus className="h-4 w-4 mr-2" /> Add Step
                    </Button>
                </Panel>
            </ReactFlow>
        </div>
    );
}
