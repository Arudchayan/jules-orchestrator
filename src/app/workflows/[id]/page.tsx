"use client";

import {
    type Node as FlowNode,
    type Edge,
    addEdge,
    type Connection,
    applyNodeChanges,
    applyEdgeChanges,
    type NodeChange,
    type EdgeChange,
} from "@xyflow/react";
import { useParams, useRouter } from "next/navigation";
import { useAppStore, type WorkflowStep } from "@/lib/store";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { toast } from "sonner";
import { useDebounce } from "@/hooks/use-debounce";
import { useFlowHistory } from "@/hooks/use-flow-history";
import { WORKFLOW_START_NODE_ID } from "./workflow-editor-constants";
import { buildInitialNodesAndEdges, mergeSavedLayoutIntoNodes } from "./workflow-editor-graph";
import { graphToWorkflowSteps, buildLayoutJson } from "./workflow-editor-persist";
import { useWorkflowEditorShortcuts } from "./use-workflow-editor-shortcuts";
import { WorkflowFlowCanvas } from "./components/workflow-flow-canvas-dynamic";
import { WorkflowNotFound } from "./components/workflow-not-found";
import { WorkflowEditorToolbar } from "./components/workflow-editor-toolbar";
import { WorkflowStepEditSheet } from "./components/workflow-step-edit-sheet";

export default function WorkflowEditorPage() {
    const params = useParams();
    const router = useRouter();
    const workflows = useAppStore((s) => s.workflows);
    const updateWorkflow = useAppStore((s) => s.updateWorkflow);
    const workflowId = params.id as string;

    const workflow = useMemo(() => {
        for (const w of workflows) {
            if (w.id === workflowId) return w;
        }
        return undefined;
    }, [workflows, workflowId]);

    const [nodes, setNodes] = useState<FlowNode[]>([]);
    const [edges, setEdges] = useState<Edge[]>([]);

    const [isSaving, setIsSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);

    const graphData = useMemo(() => ({ nodes, edges }), [nodes, edges]);
    const debouncedData = useDebounce(graphData, 1000);

    const { takeSnapshot, undo, redo, canUndo, canRedo, setHistoryState } = useFlowHistory();

    const hasInitialized = useRef(false);

    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [tempStepData, setTempStepData] = useState<Partial<WorkflowStep> | null>(null);

    useEffect(() => {
        if (!workflow) return;

        const { nodes: initialNodes, edges: initialEdges } = buildInitialNodesAndEdges(workflow);

        if (!hasInitialized.current) {
            let useAutoLayout = true;
            let loadedNodes = initialNodes;
            let loadedEdges = initialEdges;

            const hadSavedLayout = mergeSavedLayoutIntoNodes(initialNodes, workflow.layoutJson);
            if (hadSavedLayout) {
                useAutoLayout = false;
            }

            if (useAutoLayout && initialNodes.length > 0) {
                void import("./workflow-editor-layout").then(async ({ getLayoutedElements }) => {
                    const layouted = await getLayoutedElements(initialNodes, initialEdges);
                    setNodes(layouted.nodes);
                    setEdges(layouted.edges);
                    setHistoryState(layouted.nodes, layouted.edges);
                });
            } else {
                // eslint-disable-next-line react-hooks/set-state-in-effect
                setNodes(loadedNodes);
                setEdges(loadedEdges);
                setHistoryState(loadedNodes, loadedEdges);
            }

            hasInitialized.current = true;
        }
    }, [workflow, setNodes, setEdges, setHistoryState]);

    const onNodesChange = useCallback(
        (changes: NodeChange[]) => {
            setNodes((nds) => {
                const nextNodes = applyNodeChanges(changes, nds);
                if (changes.some((c) => c.type === "remove")) {
                    takeSnapshot(nextNodes, edges);
                }
                return nextNodes;
            });
        },
        [takeSnapshot, edges],
    );

    const onEdgesChange = useCallback(
        (changes: EdgeChange[]) => {
            setEdges((eds) => {
                const nextEdges = applyEdgeChanges(changes, eds);
                if (changes.some((c) => c.type === "remove")) {
                    takeSnapshot(nodes, nextEdges);
                }
                return nextEdges;
            });
        },
        [takeSnapshot, nodes],
    );

    const onConnect = useCallback(
        (params: Connection) => {
            setEdges((eds) => {
                const newEdges = addEdge(
                    { ...params, type: "smoothstep", markerEnd: { type: "arrowclosed" as const } },
                    eds,
                );
                takeSnapshot(nodes, newEdges);
                return newEdges;
            });
        },
        [setEdges, nodes, takeSnapshot],
    );

    const onNodeDragStop = useCallback(
        (_event: MouseEvent, _node: FlowNode, draggedNodes: FlowNode[]) => {
            takeSnapshot(draggedNodes, edges);
        },
        [takeSnapshot, edges],
    );

    const onNodeClick = useCallback((_event: MouseEvent, node: FlowNode) => {
        if (node.id === WORKFLOW_START_NODE_ID) return;
        setSelectedNodeId(node.id);
        setTempStepData((node.data.step as Partial<WorkflowStep>) || {});
        setIsSheetOpen(true);
    }, []);

    const saveWorkflowData = useCallback(
        (nodesToSave: FlowNode[], edgesToSave: Edge[], isAutoSave = false) => {
            if (!workflowId) return;

            const newSteps = graphToWorkflowSteps(nodesToSave, edgesToSave);
            const layoutJson = buildLayoutJson(nodesToSave, edgesToSave);

            updateWorkflow(workflowId, {
                steps: newSteps,
                layoutJson,
                updatedAt: new Date().toISOString(),
            });

            setLastSaved(new Date());

            if (!isAutoSave) {
                toast.success("Workflow saved!");
            }
        },
        [workflowId, updateWorkflow],
    );

    const handleSaveLayout = () => {
        saveWorkflowData(nodes, edges, false);
    };

    useEffect(() => {
        if (!hasInitialized.current) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        saveWorkflowData(debouncedData.nodes, debouncedData.edges, true);
        setIsSaving(false);
    }, [debouncedData, saveWorkflowData]);

    useEffect(() => {
        if (!hasInitialized.current) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setIsSaving(true);
    }, [nodes, edges]);

    const handleResetLayout = () => {
        void import("./workflow-editor-layout").then(async ({ getLayoutedElements }) => {
            const layouted = await getLayoutedElements(nodes, edges);
            setNodes([...layouted.nodes]);
            setEdges([...layouted.edges]);
            takeSnapshot([...layouted.nodes], [...layouted.edges]);
            toast.success("Layout reset to default!");
        });
    };

    const handleAddStep = () => {
        const id = crypto.randomUUID();
        setSelectedNodeId(id);
        setTempStepData({
            id,
            type: "session",
            name: "New Session",
            config: {},
        });
        setIsSheetOpen(true);
    };

    const handleUndo = useCallback(() => {
        const state = undo();
        if (state) {
            setNodes(state.nodes);
            setEdges(state.edges);
        }
    }, [undo]);

    const handleRedo = useCallback(() => {
        const state = redo();
        if (state) {
            setNodes(state.nodes);
            setEdges(state.edges);
        }
    }, [redo]);

    const handleSave = useCallback(() => {
        saveWorkflowData(nodes, edges, false);
    }, [saveWorkflowData, nodes, edges]);

    useWorkflowEditorShortcuts({ onUndo: handleUndo, onRedo: handleRedo, onSave: handleSave });

    if (!workflow) {
        return <WorkflowNotFound onBack={() => router.push("/workflows")} />;
    }

    const handleSheetOpenChange = (open: boolean) => {
        setIsSheetOpen(open);
        if (!open) {
            setSelectedNodeId(null);
        }
    };

    return (
        <div className="h-[calc(100vh-64px)] flex flex-col bg-background">
            <WorkflowEditorToolbar
                title={workflow.name}
                onBack={() => router.push("/workflows")}
                onUndo={handleUndo}
                onRedo={handleRedo}
                canUndo={canUndo}
                canRedo={canRedo}
                onResetLayout={handleResetLayout}
                isSaving={isSaving}
                lastSaved={lastSaved}
                onSaveLayout={handleSaveLayout}
                onSave={handleSave}
                hasPersistedLayout={Boolean(workflow.layoutJson)}
            />

            <WorkflowFlowCanvas
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeDragStop={onNodeDragStop}
                onNodeClick={onNodeClick}
                onAddStep={handleAddStep}
            />

            <WorkflowStepEditSheet
                open={isSheetOpen}
                onOpenChange={handleSheetOpenChange}
                selectedNodeId={selectedNodeId}
                tempStepData={tempStepData}
                setTempStepData={setTempStepData}
                edges={edges}
                setNodes={setNodes}
                saveWorkflowData={saveWorkflowData}
                takeSnapshot={takeSnapshot}
            />
        </div>
    );
}
