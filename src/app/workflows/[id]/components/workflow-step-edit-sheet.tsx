"use client";

import type { Dispatch, SetStateAction } from "react";
import type { Edge, Node as FlowNode } from "@xyflow/react";
import type { WorkflowStep } from "@/lib/store";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { WorkflowStepEditor } from "@/components/workflow-step-editor";
import { mergeStepEditorIntoNodes } from "../workflow-editor-merge-step";

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    selectedNodeId: string | null;
    tempStepData: Partial<WorkflowStep> | null;
    setTempStepData: Dispatch<SetStateAction<Partial<WorkflowStep> | null>>;
    edges: Edge[];
    setNodes: Dispatch<SetStateAction<FlowNode[]>>;
    saveWorkflowData: (nodesToSave: FlowNode[], edgesToSave: Edge[], isAutoSave?: boolean) => void;
    takeSnapshot: (nodes: FlowNode[], edges: Edge[]) => void;
};

export function WorkflowStepEditSheet({
    open,
    onOpenChange,
    selectedNodeId,
    tempStepData,
    setTempStepData,
    edges,
    setNodes,
    saveWorkflowData,
    takeSnapshot,
}: Props) {
    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="w-[400px] sm:w-[540px] overflow-y-auto">
                <SheetHeader>
                    <SheetTitle>Edit Step</SheetTitle>
                </SheetHeader>
                {selectedNodeId && tempStepData && (
                    <WorkflowStepEditor
                        step={tempStepData}
                        onChange={(step) => setTempStepData((prev) => ({ ...prev, ...step }))}
                        onSave={() => {
                            if (!selectedNodeId || !tempStepData) return;

                            setNodes((nds) => {
                                const newNodes = mergeStepEditorIntoNodes(nds, selectedNodeId, tempStepData);
                                saveWorkflowData(newNodes, edges, true);
                                takeSnapshot(newNodes, edges);
                                return newNodes;
                            });
                            onOpenChange(false);
                        }}
                        onCancel={() => onOpenChange(false)}
                    />
                )}
            </SheetContent>
        </Sheet>
    );
}
