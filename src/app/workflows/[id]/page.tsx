"use client";

import {
    ReactFlow,
    Background,
    Controls,
    MiniMap,
    useNodesState,
    useEdgesState,
    type Node,
    type Edge,
    addEdge,
    Connection,
    MarkerType,
    Panel
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useParams, useRouter } from "next/navigation";
import { useAppStore, type WorkflowStep } from "@/lib/store";
import { Button } from "@/components/ui";
import { ArrowLeft, LayoutGrid, Plus, Save } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import dagre from "dagre";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { WorkflowStepEditor } from "@/components/workflow-step-editor";
import { PresenceAvatars } from "@/components/presence-avatars";

const nodeWidth = 172;
const nodeHeight = 36;

const getLayoutedElements = (nodes: Node[], edges: Edge[]) => {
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

    const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [tempStepData, setTempStepData] = useState<Partial<WorkflowStep> | null>(null);

    // 1. Load Workflow -> Graph
    useEffect(() => {
        if (!workflow) return;

        const initialNodes: Node[] = workflow.steps.map((step) => ({
            id: step.id,
            data: {
                label: step.name || step.type,
                stepType: step.type,
                step: step // Store full step data
            },
            position: { x: 0, y: 0 },
            style: {
                background: '#1e293b',
                color: '#f8fafc',
                border: '1px solid #334155',
                padding: '10px',
                borderRadius: '5px',
                minWidth: '150px',
                textAlign: 'center'
            }
        }));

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

        if (initialNodes.length > 0) {
            const layouted = getLayoutedElements(initialNodes, initialEdges);
            setNodes(layouted.nodes);
            setEdges(layouted.edges);
        } else {
             setNodes([{
                 id: 'start',
                 type: 'input',
                 data: { label: 'Start' },
                 position: { x: 250, y: 5 },
                 style: { background: '#10b981', color: '#fff', border: 'none', borderRadius: '20px' }
             }]);
        }
    }, [workflow, setNodes, setEdges]);

    const onConnect = useCallback(
        (params: Connection) => setEdges((eds) => addEdge({ ...params, type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed } }, eds)),
        [setEdges],
    );

    const onNodeClick = useCallback((event: React.MouseEvent, node: Node) => {
        if (node.id === 'start') return;
        setSelectedNodeId(node.id);
        setTempStepData((node.data.step as Partial<WorkflowStep>) || {});
        setIsSheetOpen(true);
    }, []);

    const handleSave = () => {
        if (!workflow) return;

        // Convert Graph -> Workflow Steps
        // This is a simplified conversion. It assumes the graph structure is valid.
        // In a real app, we'd need complex validation.

        const newSteps: WorkflowStep[] = nodes
            .filter(n => n.id !== 'start') // Exclude dummy start node
            .map((node) => {
                const stepData = node.data.step as Partial<WorkflowStep> | undefined;
                const outEdges = edges.filter(e => e.source === node.id);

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

        updateWorkflow(workflow.id, {
            steps: newSteps,
            updatedAt: new Date().toISOString()
        });

        toast.success("Workflow saved!");
    };

    const handleSaveLayout = () => {
        if (!workflow) return;

        const layoutJson = JSON.stringify({ nodes, edges });
        updateWorkflow(workflow.id, {
            layoutJson,
            updatedAt: new Date().toISOString()
        });
        toast.success("Layout saved!");
    };

    const handleAddStep = () => {
        const id = crypto.randomUUID();
        const newNode: Node = {
            id,
            position: { x: 100, y: 100 },
            data: { label: 'New Session', stepType: 'session' },
            style: {
                background: '#1e293b',
                color: '#f8fafc',
                border: '1px solid #334155',
                padding: '10px',
                borderRadius: '5px',
                minWidth: '150px',
                textAlign: 'center'
            }
        };
        setNodes((nds) => [...nds, newNode]);
    };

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
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-slate-900/50 backdrop-blur z-10">
                <div className="flex items-center gap-4">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => router.push("/workflows")}
                        aria-label="Back to workflows"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <div>
                        <h1 className="text-xl font-bold">{workflow.name}</h1>
                        <p className="text-xs text-white/50">Visual Editor</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <PresenceAvatars seed={workflow.id} max={4} size="md" />
                    <Button size="sm" variant="secondary" onClick={handleSaveLayout}>
                        <LayoutGrid className="h-4 w-4 mr-2" />
                        Save Layout
                    </Button>
                    <Button size="sm" onClick={handleSave}>
                        <Save className="h-4 w-4 mr-2" />
                        Save Changes
                    </Button>
                </div>
            </div>

            {/* Editor Canvas */}
            <div className="flex-1 w-full h-full">
                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    onNodeClick={onNodeClick}
                    fitView
                    className="bg-slate-950"
                >
                    <Background color="#334155" gap={16} />
                    <Controls className="bg-slate-800 border-slate-700 fill-slate-300" />
                    <MiniMap className="bg-slate-800 border-slate-700" nodeColor="#64748b" />
                    <Panel position="top-right">
                        <Button size="sm" onClick={handleAddStep} variant="secondary">
                            <Plus className="h-4 w-4 mr-2" /> Add Step
                        </Button>
                    </Panel>
                </ReactFlow>
            </div>

            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                <SheetContent className="w-[400px] sm:w-[540px] overflow-y-auto">
                    <SheetHeader>
                        <SheetTitle>Edit Step</SheetTitle>
                    </SheetHeader>
                    {selectedNodeId && tempStepData && (
                        <WorkflowStepEditor
                            step={tempStepData}
                            onChange={(step) => setTempStepData((prev) => ({ ...prev, ...step }))}
                            onSave={() => {
                                setNodes((nds) => nds.map((node) => {
                                    if (node.id === selectedNodeId) {
                                        return {
                                            ...node,
                                            data: {
                                                ...node.data,
                                                label: tempStepData.name || tempStepData.type,
                                                stepType: tempStepData.type,
                                                step: { ...(node.data.step as object), ...tempStepData }
                                            }
                                        };
                                    }
                                    return node;
                                }));
                                setIsSheetOpen(false);
                            }}
                            onCancel={() => setIsSheetOpen(false)}
                        />
                    )}
                </SheetContent>
            </Sheet>
        </div>
    );
}
