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
    Connection
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useParams, useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui";
import { ArrowLeft, Save } from "lucide-react";

// Initial nodes for a new workflow
const initialNodes: Node[] = [
    { id: '1', position: { x: 100, y: 100 }, data: { label: 'Start' }, type: 'input' },
];

export default function WorkflowEditorPage() {
    const params = useParams();
    const router = useRouter();
    const { workflows, updateWorkflow: _updateWorkflow } = useAppStore();
    const workflowId = params.id as string;

    // In a real app, we'd load this from the store/backend
    const workflow = workflows.find(w => w.id === workflowId);

    const [nodes, _setNodes, onNodesChange] = useNodesState(initialNodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

    const onConnect = (params: Connection) => setEdges((eds) => addEdge(params, eds));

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
        <div className="h-screen flex flex-col bg-slate-950">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-slate-900/50 backdrop-blur">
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
                <div className="flex gap-2">
                    <Button variant="outline" size="sm">
                        Discard info
                    </Button>
                    <Button size="sm">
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
                    fitView
                    className="bg-slate-950"
                >
                    <Background color="#334155" gap={16} />
                    <Controls className="bg-slate-800 border-slate-700 fill-slate-300" />
                    <MiniMap className="bg-slate-800 border-slate-700" nodeColor="#64748b" />
                </ReactFlow>
            </div>
        </div>
    );
}
