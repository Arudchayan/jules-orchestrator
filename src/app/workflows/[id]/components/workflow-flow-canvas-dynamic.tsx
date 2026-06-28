"use client";

import dynamic from "next/dynamic";
import type { Node as FlowNode, Edge, Connection, NodeChange, EdgeChange } from "@xyflow/react";
import type { MouseEvent } from "react";
import { FlowCanvasLoading } from "./flow-canvas-loading";
import { LazyLoad } from "@/components/lazy-load";

const FlowCanvasDynamic = dynamic(() => import("./flow-canvas"), {
    ssr: false,
    loading: () => <FlowCanvasLoading />,
});

interface WorkflowFlowCanvasProps {
    nodes: FlowNode[];
    edges: Edge[];
    onNodesChange: (changes: NodeChange[]) => void;
    onEdgesChange: (changes: EdgeChange[]) => void;
    onConnect: (params: Connection) => void;
    onNodeDragStop: (event: React.MouseEvent | globalThis.MouseEvent | TouchEvent, node: FlowNode, nodes: FlowNode[]) => void;
    onNodeClick: (event: React.MouseEvent, node: FlowNode) => void;
    onAddStep: () => void;
}

export function WorkflowFlowCanvas(props: WorkflowFlowCanvasProps) {
    return (
        <LazyLoad className="flex-1 w-full min-h-0" placeholder={<FlowCanvasLoading />} rootMargin="0px">
            <FlowCanvasDynamic {...props} />
        </LazyLoad>
    );
}
