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
    onNodeDragStop: (event: any, node: FlowNode, nodes: FlowNode[]) => void;
    onNodeClick: (event: any, node: FlowNode) => void;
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
        <div
            className="flex-1 w-full h-full relative ui-surface-inset"
            style={{
                backgroundImage:
                    "radial-gradient(circle at 18% 12%, hsl(var(--primary) / 0.09), transparent 34%), radial-gradient(circle at 82% 78%, hsl(var(--chart-2) / 0.08), transparent 38%)",
            }}
        >
            <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeDragStop={onNodeDragStop}
                onNodeClick={onNodeClick}
                fitView
                className="bg-transparent"
                defaultEdgeOptions={{
                    type: "smoothstep",
                    markerEnd: { type: "arrowclosed" },
                    style: { stroke: "hsl(var(--muted-foreground) / 0.55)", strokeWidth: 1.5 },
                }}
            >
                <Background color="hsl(var(--muted-foreground) / 0.22)" gap={22} size={1.5} />
                <Controls
                    className="!rounded-2xl border-border !shadow-token-sm"
                    showInteractive={false}
                />
                <MiniMap
                    className="!rounded-2xl border-border/80 !bg-background/80"
                    maskColor="hsl(var(--background) / 0.6)"
                    nodeColor="hsl(var(--primary))"
                    nodeStrokeColor="hsl(var(--muted-foreground) / 0.6)"
                />
                <Panel position="top-right" className="mr-2 mt-2">
                    <Button
                        size="sm"
                        onClick={onAddStep}
                        variant="secondary"
                        className="min-h-[44px] rounded-xl border-border/70 bg-card/90 shadow-token-sm backdrop-blur sm:min-h-0"
                    >
                        <Plus className="h-4 w-4 mr-2" /> Add Step
                    </Button>
                </Panel>
            </ReactFlow>
        </div>
    );
}
