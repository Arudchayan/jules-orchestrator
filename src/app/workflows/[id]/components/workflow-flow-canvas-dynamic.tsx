"use client";

import dynamic from "next/dynamic";
import { FlowCanvasLoading } from "./flow-canvas-loading";

export const WorkflowFlowCanvas = dynamic(() => import("./flow-canvas"), {
    ssr: false,
    loading: () => <FlowCanvasLoading />,
});
