"use client";

import {
    type Node as FlowNode,
    type Edge,
    addEdge,
    type Connection,
    MarkerType,
    applyNodeChanges,
    applyEdgeChanges,
    type NodeChange,
    type EdgeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import dynamic from "next/dynamic";

const ReactFlow = dynamic(() => import("@xyflow/react").then(mod => mod.ReactFlow), { ssr: false });
const Background = dynamic(() => import("@xyflow/react").then(mod => mod.Background), { ssr: false });
const Controls = dynamic(() => import("@xyflow/react").then(mod => mod.Controls), { ssr: false });
const MiniMap = dynamic(() => import("@xyflow/react").then(mod => mod.MiniMap), { ssr: false });
const Panel = dynamic(() => import("@xyflow/react").then(mod => mod.Panel), { ssr: false });
import { useParams, useRouter } from "next/navigation";
import { useAppStore, type WorkflowStep } from "@/lib/store";
import { Button } from "@/components/ui";
import { ArrowLeft, LayoutGrid, Plus, Save, RotateCcw, Undo, Redo } from "@/components/icons";
import { Loader2, Check } from "lucide-react";
import { useCallback, useEffect, useState, useRef } from "react";
import dagre from "dagre";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useDebounce } from "@/hooks/use-debounce";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { WorkflowStepEditor } from "@/components/workflow-step-editor";
import { PresenceAvatars } from "@/components/presence-avatars";
import { useFlowHistory } from "@/hooks/use-flow-history";
import { useMemo } from "react";

const nodeWidth = 172;
const nodeHeight = 36;

const getLayoutedElements = (nodes: FlowNode[], edges: Edge[]) => {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));

  dagreGraph.setGraph({ rankdir: 'TB' });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  const layoutedNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    return {
      ...node,
      position: {
        x: nodeWithPosition.x - nodeWidth / 2,
        y: nodeWithPosition.y - nodeHeight / 2,
      },
    };
  });

  return { nodes: layoutedNodes, edges };
};

export default function WorkflowEditorPage() {
    const params = useParams();
    const router = useRouter();
    const { workflows, updateWorkflow } = useAppStore();
    const workflowId = params.id as string;

    const workflow = workflows.find(w => w.id === workflowId);

    // Replaced useNodesState/useEdgesState with useState + history management
    const [nodes, setNodes] = useState<FlowNode[]>([]);
    const [edges, setEdges] = useState<Edge[]>([]);

    // Autosave state
    const [isSaving, setIsSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);

    const graphData = useMemo(() => ({ nodes, edges }), [nodes, edges]);
    const debouncedData = useDebounce(graphData, 1000);

    const {
        takeSnapshot,
        undo,
        redo,
        canUndo,
        canRedo,
        setHistoryState
    } = useFlowHistory();

    // Track if we've done the initial load to prevent overwriting user drags on subsequent updates
    const hasInitialized = useRef(false);

    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [tempStepData, setTempStepData] = useState<Partial<WorkflowStep> | null>(null);

    // 1. Load Workflow -> Graph
    useEffect(() => {
        if (!workflow) return;

        // Map workflow steps to "fresh" nodes (data/connections)
        const initialNodes: FlowNode[] = [
            {
                id: 'start',
                type: 'input',
                data: { label: 'Start' },
                position: { x: 250, y: 5 },
                style: { background: '#10b981', color: '#fff', border: 'none', borderRadius: '20px' }
            },
            ...workflow.steps.map((step) => ({
                id: step.id,
                data: {
                    label: step.name || step.type,
                    stepType: step.type,
                    step: step // Store full step data
                },
                // Default position (will be overridden)
                position: { x: 0, y: 0 },
                style: {
                    background: '#1e293b',
                    color: '#f8fafc',
                    border: '1px solid #334155',
                    padding: '10px',
                    borderRadius: '5px',
                    minWidth: '150px',
                    textAlign: 'center' as const
                }
            }))
        ];

        const initialEdges: Edge[] = [];

        workflow.steps.forEach((step) => {
            if (step.nextStepId) {
                initialEdges.push({
                    id: `${step.id}-${step.nextStepId}`,
                    source: step.id,
                    target: step.nextStepId,
                    type: 'smoothstep',
                    markerEnd: { type: MarkerType.ArrowClosed },
                });
            }
            if (step.conditionTrueStepId) {
                initialEdges.push({
                    id: `${step.id}-true-${step.conditionTrueStepId}`,
                    source: step.id,
                    target: step.conditionTrueStepId,
                    label: 'True',
                    type: 'smoothstep',
                    markerEnd: { type: MarkerType.ArrowClosed },
                    style: { stroke: '#10b981' }
                });
            }
            if (step.conditionFalseStepId) {
                initialEdges.push({
                    id: `${step.id}-false-${step.conditionFalseStepId}`,
                    source: step.id,
                    target: step.conditionFalseStepId,
                    label: 'False',
                    type: 'smoothstep',
                    markerEnd: { type: MarkerType.ArrowClosed },
                    style: { stroke: '#ef4444' }
                });
            }
        });

        // First Load Logic
        if (!hasInitialized.current) {
            let useAutoLayout = true;
            let loadedNodes = initialNodes;
            let loadedEdges = initialEdges;

            // Try to load saved layout
            if (workflow.layoutJson) {
                try {
                    const savedLayout = JSON.parse(workflow.layoutJson);
                    if (savedLayout.nodes && Array.isArray(savedLayout.nodes)) {
                        const savedNodes = savedLayout.nodes as FlowNode[];
                        const savedNodeMap = new Map<string, FlowNode>(savedNodes.map(n => [n.id, n]));

                        // Apply saved positions to fresh nodes
                        let matchCount = 0;
                        initialNodes.forEach(node => {
                            const saved = savedNodeMap.get(node.id);
                            if (saved) {
                                node.position = saved.position;
                                matchCount++;
                            }
                        });

                        // If we matched at least one node, assume the layout is valid and don't auto-layout
                        if (matchCount > 0) {
                            useAutoLayout = false;
                        }
                    }
                } catch (e) {
                    console.error("Failed to parse layoutJson", e);
                }
            }

            if (useAutoLayout && initialNodes.length > 0) {
                const layouted = getLayoutedElements(initialNodes, initialEdges);
                loadedNodes = layouted.nodes;
                loadedEdges = layouted.edges;
            }

            setNodes(loadedNodes);
            setEdges(loadedEdges);

            // Initialize history
            setHistoryState(loadedNodes, loadedEdges);

            hasInitialized.current = true;
        } else {
            // Update Logic (Preserve positions) - Not strictly needed if we assume editor is source of truth?
            // But if workflow updates from elsewhere (e.g. background sync), this handles it.
            // We probably shouldn't update history here automatically as it might be confusing.
        }

    }, [workflow, setNodes, setEdges, setHistoryState]);

    // Handle Changes
    const onNodesChange = useCallback(
        (changes: NodeChange[]) => {
            setNodes((nds) => {
                const nextNodes = applyNodeChanges(changes, nds);
                // Snapshot on deletion
                if (changes.some((c) => c.type === 'remove')) {
                    takeSnapshot(nextNodes, edges);
                }
                return nextNodes;
            });
        },
        [takeSnapshot, edges]
    );

    const onEdgesChange = useCallback(
        (changes: EdgeChange[]) => {
            setEdges((eds) => {
                const nextEdges = applyEdgeChanges(changes, eds);
                // Snapshot on deletion
                if (changes.some((c) => c.type === 'remove')) {
                    takeSnapshot(nodes, nextEdges);
                }
                return nextEdges;
            });
        },
        [takeSnapshot, nodes]
    );

    const onConnect = useCallback(
        (params: Connection) => {
            setEdges((eds) => {
                const newEdges = addEdge({ ...params, type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed } }, eds);
                takeSnapshot(nodes, newEdges);
                return newEdges;
            });
        },
        [setEdges, nodes, takeSnapshot],
    );

    const onNodeDragStop = useCallback((_event: React.MouseEvent, _node: FlowNode, nodes: FlowNode[]) => {
        // Snapshot position change
        // Note: 'nodes' argument contains the updated nodes
        takeSnapshot(nodes, edges);
    }, [takeSnapshot, edges]);

    const onNodeClick = useCallback((_event: React.MouseEvent, node: FlowNode) => {
        if (node.id === 'start') return;
        setSelectedNodeId(node.id);
        setTempStepData((node.data.step as Partial<WorkflowStep>) || {});
        setIsSheetOpen(true);
    }, []);

    // Helper for saving
    const saveWorkflowData = useCallback((nodesToSave: FlowNode[], edgesToSave: Edge[], isAutoSave = false) => {
         if (!workflowId) return;

        // Convert Graph -> Workflow Steps
        const newSteps: WorkflowStep[] = nodesToSave
            .filter(n => n.id !== 'start') // Exclude dummy start node
            .map((node) => {
                const stepData = node.data.step as Partial<WorkflowStep> | undefined;
                const outEdges = edgesToSave.filter(e => e.source === node.id);

                const nextStepId = outEdges.find(e => !e.label)?.target;
                const conditionTrueStepId = outEdges.find(e => e.label === 'True')?.target;
                const conditionFalseStepId = outEdges.find(e => e.label === 'False')?.target;

                return {
                    id: node.id,
                    type: (node.data.stepType as WorkflowStep['type']) || 'session',
                    name: (node.data.label as string) || 'New Step',
                    config: stepData?.config || {},
                    nextStepId: nextStepId,
                    conditionTrueStepId: conditionTrueStepId,
                    conditionFalseStepId: conditionFalseStepId
                };
            });

        // Ensure the step connected to "Start" is first in the list
        const startEdge = edgesToSave.find(e => e.source === 'start');
        if (startEdge) {
            const firstNodeId = startEdge.target;
            const firstStepIndex = newSteps.findIndex(s => s.id === firstNodeId);
            if (firstStepIndex > 0) {
                const [firstStep] = newSteps.splice(firstStepIndex, 1);
                newSteps.unshift(firstStep);
            }
        }

        const layoutJson = JSON.stringify({ nodes: nodesToSave, edges: edgesToSave });

        updateWorkflow(workflowId, {
            steps: newSteps,
            layoutJson,
            updatedAt: new Date().toISOString()
        });

        setLastSaved(new Date());

        if (!isAutoSave) {
            toast.success("Workflow saved!");
        }
    }, [workflowId, updateWorkflow]);

    const handleSave = () => {
        saveWorkflowData(nodes, edges, false);
    };

    const handleSaveLayout = () => {
        // Kept for backward compatibility/explicit action, but effectively does same as saveWorkflowData
        saveWorkflowData(nodes, edges, false);
    };

    // Autosave Effect
    useEffect(() => {
        if (!hasInitialized.current) return;

        // Skip if nothing changed (deep check might be expensive, so we rely on debounce)
        // But initial load shouldn't trigger save. hasInitialized handles that.

        saveWorkflowData(debouncedData.nodes, debouncedData.edges, true);
        setIsSaving(false);
    }, [debouncedData, saveWorkflowData]);

    // Set saving state immediately on change
    useEffect(() => {
        if (!hasInitialized.current) return;
        setIsSaving(true);
    }, [nodes, edges]);

    const handleResetLayout = () => {
        const layouted = getLayoutedElements(nodes, edges);
        setNodes([...layouted.nodes]);
        setEdges([...layouted.edges]);
        takeSnapshot([...layouted.nodes], [...layouted.edges]);
        toast.success("Layout reset to default!");
    };

    const handleAddStep = () => {
        const id = crypto.randomUUID();
        setSelectedNodeId(id);
        setTempStepData({
            id,
            type: 'session',
            name: 'New Session',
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

    // Keyboard Shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
                if (e.shiftKey) {
                    handleRedo();
                } else {
                    handleUndo();
                }
                e.preventDefault();
            } else if ((e.metaKey || e.ctrlKey) && e.key === 'y') {
                handleRedo();
                e.preventDefault();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleUndo, handleRedo]);

    if (!workflow) {
        return (
            <div className="flex h-screen items-center justify-center">
                <div className="text-center">
                    <h2 className="text-xl font-semibold mb-2">Workflow Not Found</h2>
                    <Button onClick={() => router.push("/workflows")}>
                        <ArrowLeft className="h-4 w-4 mr-2" />
                        Back to Workflows
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="h-[calc(100vh-64px)] flex flex-col bg-slate-950">
            {/* Header */}
            <div className="flex flex-wrap md:flex-nowrap items-center justify-between px-4 sm:px-6 py-4 gap-4 border-b border-white/10 bg-slate-900/50 backdrop-blur z-10">
                <div className="flex items-center gap-4 w-full md:w-auto min-w-0">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => router.push("/workflows")}
                        aria-label="Back to workflows"
                        className="shrink-0 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <div className="min-w-0 flex-1">
                        <h1 className="text-lg sm:text-xl font-bold truncate">{workflow.name}</h1>
                        <p className="text-xs text-white/50">Visual Editor</p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
                     <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={handleUndo}
                                    disabled={!canUndo}
                                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                                >
                                    <Undo className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={handleRedo}
                                    disabled={!canRedo}
                                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                                >
                                    <Redo className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Redo (Ctrl+Y)</TooltipContent>
                        </Tooltip>
                    </TooltipProvider>

                    <div className="hidden sm:block h-6 w-px bg-white/10 mx-2" />

                    <div className="hidden sm:flex items-center">
                        <PresenceAvatars seed={workflow.id} max={4} size="md" />
                    </div>

                    <div className="hidden sm:block h-6 w-px bg-white/10 mx-2" />

                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button size="icon" variant="ghost" onClick={handleResetLayout} className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0">
                                    <RotateCcw className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>Reset to Auto-Layout</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                    <div className="flex items-center ml-2 mr-2 text-xs text-muted-foreground/80 min-w-[70px]">
                        {isSaving ? (
                            <div className="flex items-center gap-1.5 animate-pulse text-primary">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                <span className="hidden sm:inline">Saving...</span>
                            </div>
                        ) : lastSaved ? (
                            <div className="flex items-center gap-1.5 text-emerald-500 transition-all duration-500">
                                <Check className="h-3 w-3" />
                                <span className="hidden sm:inline">Saved</span>
                            </div>
                        ) : null}
                    </div>

                    <Button size="sm" variant="secondary" onClick={handleSaveLayout} className="hidden sm:flex min-h-[44px] sm:min-h-0">
                        <LayoutGrid className="h-4 w-4 mr-2" />
                        <span className="hidden lg:inline">Save Layout</span>
                    </Button>
                    <Button size="sm" onClick={handleSave} className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0">
                        <Save className="h-4 w-4 mr-2" />
                        <span className="hidden lg:inline">Save Now</span>
                        <span className="lg:hidden">Save</span>
                    </Button>
                </div>
            </div>

            {/* Editor Canvas */}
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
                        <Button size="sm" onClick={handleAddStep} variant="secondary" className="min-h-[44px] sm:min-h-0">
                            <Plus className="h-4 w-4 mr-2" /> Add Step
                        </Button>
                    </Panel>
                </ReactFlow>
            </div>

            <Sheet
                open={isSheetOpen}
                onOpenChange={(open) => {
                    setIsSheetOpen(open);
                    if (!open) {
                        setSelectedNodeId(null);
                    }
                }}
            >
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
                                    const updatedStepType = (tempStepData.type as WorkflowStep['type']) || 'session';
                                    const updatedNodeLabel = tempStepData.name || updatedStepType;

                                    let nodeUpdated = false;
                                    const newNodes = nds.map((node) => {
                                        if (node.id === selectedNodeId) {
                                            nodeUpdated = true;
                                            return {
                                                ...node,
                                                data: {
                                                    ...node.data,
                                                    label: updatedNodeLabel,
                                                    stepType: updatedStepType,
                                                    step: { ...(node.data.step as object), ...tempStepData }
                                                }
                                            };
                                        }
                                        return node;
                                    });

                                    if (!nodeUpdated) {
                                        newNodes.push({
                                            id: selectedNodeId,
                                            position: { x: 100, y: 100 },
                                            data: {
                                                label: updatedNodeLabel,
                                                stepType: updatedStepType,
                                                step: tempStepData,
                                            },
                                            style: {
                                                background: '#1e293b',
                                                color: '#f8fafc',
                                                border: '1px solid #334155',
                                                padding: '10px',
                                                borderRadius: '5px',
                                                minWidth: '150px',
                                                textAlign: 'center',
                                            },
                                        });
                                    }

                                    saveWorkflowData(newNodes, edges, true);
                                    takeSnapshot(newNodes, edges);
                                    return newNodes;
                                });
                                setSelectedNodeId(null);
                                setIsSheetOpen(false);
                            }}
                            onCancel={() => {
                                setSelectedNodeId(null);
                                setIsSheetOpen(false);
                            }}
                        />
                    )}
                </SheetContent>
            </Sheet>
        </div>
    );
}
