/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import { Card, Input, Spinner } from "@/components/ui";
import { Search, Brain } from "lucide-react";

// Graph node and link types
interface GraphNode {
    id: string;
    name: string;
    group: string;
    val: number;
    x?: number;
    y?: number;
    z?: number;
}

interface GraphLink {
    source: string | GraphNode;
    target: string | GraphNode;
}

interface GraphData {
    nodes: GraphNode[];
    links: GraphLink[];
}



// Dynamically import ForceGraph3D to avoid SSR issues
const ForceGraph3D = dynamic(() => import("react-force-graph-3d"), {
    ssr: false,
    loading: () => <div className="flex h-full items-center justify-center"><Spinner className="h-8 w-8 text-indigo-400" /></div>
});

// Mock Data for the Knowledge Graph
const MOCK_GRAPH_DATA: GraphData = {
    nodes: [
        // Core Concepts
        { id: "core", name: "Jules Core", group: "core", val: 20 },
        { id: "auth", name: "Authentication", group: "module", val: 10 },
        { id: "db", name: "Database", group: "module", val: 10 },
        { id: "api", name: "API Layer", group: "module", val: 10 },
        { id: "ui", name: "UI Components", group: "module", val: 10 },

        // Files
        { id: "f1", name: "auth.ts", group: "file", val: 5 },
        { id: "f2", name: "user-model.prisma", group: "file", val: 5 },
        { id: "f3", name: "route.ts", group: "file", val: 5 },
        { id: "f4", name: "button.tsx", group: "file", val: 5 },
        { id: "f5", name: "session-store.ts", group: "file", val: 5 },

        // Memories / Embeddings
        { id: "m1", name: "Login Flow Logic", group: "memory", val: 3 },
        { id: "m2", name: "User Role Params", group: "memory", val: 3 },
        { id: "m3", name: "API Rate Limits", group: "memory", val: 3 },
        { id: "m4", name: "Theme Config", group: "memory", val: 3 },
    ],
    links: [
        { source: "core", target: "auth" },
        { source: "core", target: "db" },
        { source: "core", target: "api" },
        { source: "core", target: "ui" },
        { source: "auth", target: "f1" },
        { source: "db", target: "f2" },
        { source: "api", target: "f3" },
        { source: "ui", target: "f4" },
        { source: "auth", target: "m1" },
        { source: "db", target: "m2" },
        { source: "api", target: "m3" },
        { source: "ui", target: "m4" },
        { source: "f1", target: "m1" },
    ]
};

export default function MemoryPage() {
    const [searchTerm, setSearchTerm] = useState("");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fgRef = useRef<any>(null);

    // Compute graph data based on search term (using useMemo instead of setState in effect)
    const graphData = useMemo(() => {
        if (!searchTerm) {
            return MOCK_GRAPH_DATA;
        }
        // For now, we keep all data and just highlight matches via nodeColor
        return MOCK_GRAPH_DATA;
    }, [searchTerm]);

    // Focus camera on search match
    useEffect(() => {
        if (!searchTerm || !fgRef.current) return;

        const lowerSearch = searchTerm.toLowerCase();
        const filteredNodes = MOCK_GRAPH_DATA.nodes.filter(n => n.name.toLowerCase().includes(lowerSearch));

        if (filteredNodes.length > 0) {
            const node = filteredNodes[0];
            if (node.x !== undefined && node.y !== undefined && node.z !== undefined) {
                fgRef.current.cameraPosition(
                    { x: node.x, y: node.y, z: (node.z || 0) + 40 },
                    node,
                    2000
                );
            }
        }
    }, [searchTerm]);

    return (
        <div className="h-[calc(100vh-6rem)] flex flex-col gap-4 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold flex items-center gap-3">
                        <Brain className="h-8 w-8 text-indigo-400" />
                        Semantic Memory
                    </h1>
                    <p className="text-white/50 mt-1">Interactive visualization of the agent&apos;s knowledge graph</p>
                </div>
                <div className="relative w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                    <Input
                        placeholder="Search memories..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9 bg-white/5 border-white/10"
                    />
                </div>
            </div>

            {/* Legend */}
            <div className="flex gap-4 p-2">
                <div className="flex items-center gap-2 text-xs text-white/60">
                    <span className="w-3 h-3 rounded-full bg-indigo-500"></span> Core
                </div>
                <div className="flex items-center gap-2 text-xs text-white/60">
                    <span className="w-3 h-3 rounded-full bg-emerald-500"></span> Modules
                </div>
                <div className="flex items-center gap-2 text-xs text-white/60">
                    <span className="w-3 h-3 rounded-full bg-amber-500"></span> Files
                </div>
                <div className="flex items-center gap-2 text-xs text-white/60">
                    <span className="w-3 h-3 rounded-full bg-rose-500"></span> Memories
                </div>
            </div>

            {/* Graph Container */}
            <Card className="flex-1 overflow-hidden border-white/10 bg-slate-950 relative">
                <ForceGraph3D
                    ref={fgRef}
                    graphData={graphData}
                    nodeLabel="name"
                    nodeAutoColorBy="group"
                    nodeColor={(node: any) => {
                        if (searchTerm && !node.name.toLowerCase().includes(searchTerm.toLowerCase())) {
                            return 'rgba(255,255,255,0.1)';
                        }
                        switch (node.group) {
                            case 'core': return '#6366f1';
                            case 'module': return '#10b981';
                            case 'file': return '#f59e0b';
                            case 'memory': return '#f43f5e';
                            default: return '#cbd5e1';
                        }
                    }}
                    linkColor={() => 'rgba(255,255,255,0.2)'}
                    backgroundColor="#020617"
                    enableNodeDrag={false}
                    onNodeClick={(node: any) => {
                        // Focus on node
                        const distance = 40;
                        const distRatio = 1 + distance / Math.hypot(node.x || 0, node.y || 0, node.z || 0);

                        fgRef.current?.cameraPosition(
                            { x: (node.x || 0) * distRatio, y: (node.y || 0) * distRatio, z: (node.z || 0) * distRatio },
                            node,
                            3000
                        );
                    }}
                />

                {/* Overlay Info */}
                <div className="absolute bottom-4 right-4 max-w-sm pointer-events-none">
                    <div className="bg-black/80 backdrop-blur border border-white/10 p-4 rounded-xl text-xs text-white/60">
                        <p className="font-semibold text-white mb-1">Navigation Helper</p>
                        <p>• Drag to rotate camera</p>
                        <p>• Scroll to zoom</p>
                        <p>• Click nodes to focus</p>
                    </div>
                </div>
            </Card>
        </div>
    );
}
