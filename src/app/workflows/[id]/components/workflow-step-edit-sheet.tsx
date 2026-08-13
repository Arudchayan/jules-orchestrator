"use client";

import { ShieldAlert, ShieldCheck } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import type { Edge, Node as FlowNode } from "@xyflow/react";
import type { WorkflowStep } from "@/lib/store";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { WorkflowStepEditor } from "@/components/workflow-step-editor";
import { Badge } from "@/components/ui/badge";
import { analyzeWorkflowRisk } from "@/modules/adversarial";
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
    const previewRisk = tempStepData?.type
        ? analyzeWorkflowRisk({
              id: "step-preview",
              name: tempStepData.name ?? "Step preview",
              steps: [{ type: tempStepData.type, name: tempStepData.name, config: tempStepData.config ?? {} }],
          })
        : [];
    const hasRisk = previewRisk.some(
        (finding) => finding.severity === "critical" || finding.severity === "high",
    );

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="w-[400px] sm:w-[540px] overflow-y-auto">
                <SheetHeader>
                    <div className="flex items-center justify-between gap-3 pr-2">
                        <SheetTitle className="flex items-center gap-2">
                            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden />
                            Edit Step
                        </SheetTitle>
                        {tempStepData?.type ? (
                            <Badge
                                variant="outline"
                                className={
                                    hasRisk
                                        ? "border-warning/40 bg-warning/10 text-warning"
                                        : "border-success/40 bg-success/10 text-success"
                                }
                            >
                                {hasRisk ? (
                                    <ShieldAlert className="mr-1 h-3 w-3" aria-hidden />
                                ) : (
                                    <ShieldCheck className="mr-1 h-3 w-3" aria-hidden />
                                )}
                                {hasRisk ? "Risk detected" : "Reviewed"}
                            </Badge>
                        ) : null}
                    </div>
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
