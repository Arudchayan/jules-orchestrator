/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import { Brain, Search } from "lucide-react"
import dynamic from "next/dynamic"
import { useEffect, useMemo, useRef, useState } from "react"

import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

// Graph node and link types
interface GraphNode {
  id: string
  name: string
  group: string
  val: number
  updatedAt: string
  x?: number
  y?: number
  z?: number
}

interface GraphLink {
  source: string | GraphNode
  target: string | GraphNode
}

interface GraphData {
  nodes: GraphNode[]
  links: GraphLink[]
}

// Dynamically import ForceGraph3D to avoid SSR issues
const ForceGraph3D = dynamic(() => import("react-force-graph-3d"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center"><Spinner className="h-8 w-8 text-primary" /></div>
})

// Mock Data for the Knowledge Graph
const MOCK_GRAPH_DATA: GraphData = {
  nodes: [
    // Core Concepts
    { id: "core", name: "Jules Core", group: "core", val: 20, updatedAt: "2024-11-18T08:20:00Z" },
    { id: "auth", name: "Authentication", group: "module", val: 10, updatedAt: "2024-11-10T14:00:00Z" },
    { id: "db", name: "Database", group: "module", val: 10, updatedAt: "2024-10-29T09:15:00Z" },
    { id: "api", name: "API Layer", group: "module", val: 10, updatedAt: "2024-10-20T11:40:00Z" },
    { id: "ui", name: "UI Components", group: "module", val: 10, updatedAt: "2024-11-05T17:30:00Z" },

    // Files
    { id: "f1", name: "auth.ts", group: "file", val: 5, updatedAt: "2024-11-17T10:05:00Z" },
    { id: "f2", name: "user-model.prisma", group: "file", val: 5, updatedAt: "2024-11-12T16:45:00Z" },
    { id: "f3", name: "route.ts", group: "file", val: 5, updatedAt: "2024-10-15T08:50:00Z" },
    { id: "f4", name: "button.tsx", group: "file", val: 5, updatedAt: "2024-09-25T13:10:00Z" },
    { id: "f5", name: "session-store.ts", group: "file", val: 5, updatedAt: "2024-11-01T19:20:00Z" },

    // Memories / Embeddings
    { id: "m1", name: "Login Flow Logic", group: "memory", val: 3, updatedAt: "2024-11-16T12:00:00Z" },
    { id: "m2", name: "User Role Params", group: "memory", val: 3, updatedAt: "2024-11-03T07:30:00Z" },
    { id: "m3", name: "API Rate Limits", group: "memory", val: 3, updatedAt: "2024-10-07T15:25:00Z" },
    { id: "m4", name: "Theme Config", group: "memory", val: 3, updatedAt: "2024-09-02T18:00:00Z" },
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
}

export default function MemoryPage() {
  const [searchTerm, setSearchTerm] = useState("")
  const [topicFilter, setTopicFilter] = useState("all")
  const [timeFilter, setTimeFilter] = useState("all")
  const [relevanceFilter, setRelevanceFilter] = useState("all")
  const fgRef = useRef<any>(null)

  const normalizedSearch = searchTerm.trim().toLowerCase()
  const tokens = useMemo(
    () => normalizedSearch.split(/\s+/).filter(Boolean),
    [normalizedSearch]
  )
  const escapedTokens = useMemo(
    () => tokens.map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    [tokens]
  )

  const minScore = useMemo(() => {
    switch (relevanceFilter) {
      case "high":
        return 0.75
      case "medium":
        return 0.5
      case "low":
        return 0.25
      default:
        return 0
    }
  }, [relevanceFilter])

  // Use a stable reference for "now" to avoid impurities in render
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    // Wrap in setTimeout to avoid synchronous state update warnings
    const timer = setTimeout(() => setNow(Date.now()), 0)
    return () => clearTimeout(timer)
  }, [])

  const timeCutoff = useMemo(() => {
    if (timeFilter === "all" || now === null) return null
    const dayMs = 86400000
    if (timeFilter === "7d") return now - dayMs * 7
    if (timeFilter === "30d") return now - dayMs * 30
    if (timeFilter === "90d") return now - dayMs * 90
    return null
  }, [timeFilter, now])

  // Wrap getRelevanceScore in useCallback to stabilize dependencies
  const getRelevanceScore = useMemo(() => {
    return (node: GraphNode) => {
      if (!normalizedSearch) return 1
      const name = node.name.toLowerCase()
      if (name.includes(normalizedSearch)) return 1
      if (tokens.length === 0) return 0
      const matched = tokens.filter((token) => name.includes(token)).length
      return matched / tokens.length
    }
  }, [normalizedSearch, tokens])

  // Compute graph data based on search term (using useMemo instead of setState in effect)
  const searchableNodes = useMemo(() => {
    return MOCK_GRAPH_DATA.nodes.map((node) => ({
      ...node,
      _updatedAtMs: Date.parse(node.updatedAt),
      _nameLower: node.name.toLowerCase(),
    }))
  }, [])

  const graphData = useMemo(() => {
    const filteredNodes = searchableNodes.filter((node) => {
      if (topicFilter !== "all" && node.group !== topicFilter) return false
      if (timeCutoff) {
        const updatedAt = node._updatedAtMs
        if (Number.isNaN(updatedAt) || updatedAt < timeCutoff) return false
      }
      if (normalizedSearch && getRelevanceScore(node) < minScore) return false
      return true
    })

    const allowed = new Set(filteredNodes.map((node) => node.id))
    const filteredLinks = MOCK_GRAPH_DATA.links.filter((link) => {
      const source = typeof link.source === "string" ? link.source : link.source.id
      const target = typeof link.target === "string" ? link.target : link.target.id
      return allowed.has(source) && allowed.has(target)
    })

    return {
      nodes: filteredNodes,
      links: filteredLinks,
    }
  }, [getRelevanceScore, minScore, normalizedSearch, timeCutoff, topicFilter, searchableNodes])

  const searchResults = useMemo(() => {
    if (!normalizedSearch) return []
    return searchableNodes
      .map((node) => ({ node, score: getRelevanceScore(node) }))
      .filter(({ score }) => score >= minScore && score > 0)
      .sort((a, b) => b.score - a.score)
  }, [getRelevanceScore, minScore, normalizedSearch, searchableNodes])

  // Focus camera on search match
  useEffect(() => {
    if (!searchTerm || !fgRef.current) return

    const filteredNodes = searchableNodes.filter((node) =>
      node._nameLower.includes(normalizedSearch)
    )

    if (filteredNodes.length > 0) {
      const node = filteredNodes[0]
      if (node.x !== undefined && node.y !== undefined && node.z !== undefined) {
        fgRef.current.cameraPosition(
          { x: node.x, y: node.y, z: (node.z || 0) + 40 },
          node,
          2000
        )
      }
    }
  }, [searchTerm, normalizedSearch, searchableNodes])

  return (
    <div className="flex h-[calc(100vh-6rem)] flex-col gap-4 animate-in fade-in zoom-in-95 duration-500">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight">
            <Brain className="h-8 w-8 text-primary" />
            Semantic Memory
          </h1>
          <p className="mt-1 text-muted-foreground">Interactive visualization of the agent&apos;s knowledge graph</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Semantic search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="h-10 rounded-md border bg-background px-3 py-2 text-sm"
          >
            <option value="all">All topics</option>
            <option value="core">Core</option>
            <option value="module">Modules</option>
            <option value="file">Files</option>
            <option value="memory">Memories</option>
          </select>
          <select
            value={timeFilter}
            onChange={(e) => setTimeFilter(e.target.value)}
            className="h-10 rounded-md border bg-background px-3 py-2 text-sm"
          >
            <option value="all">Any time</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>
          <select
            value={relevanceFilter}
            onChange={(e) => setRelevanceFilter(e.target.value)}
            className="h-10 rounded-md border bg-background px-3 py-2 text-sm"
          >
            <option value="all">All relevance</option>
            <option value="high">High relevance</option>
            <option value="medium">Medium+</option>
            <option value="low">Low+</option>
          </select>
        </div>
      </div>

      {/* Legend + Results */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-wrap gap-4 p-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="h-3 w-3 rounded-full bg-indigo-500"></span> Core
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="h-3 w-3 rounded-full bg-emerald-500"></span> Modules
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="h-3 w-3 rounded-full bg-amber-500"></span> Files
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="h-3 w-3 rounded-full bg-rose-500"></span> Memories
          </div>
        </div>
        {normalizedSearch && (
          <Card className="w-full max-w-md border-muted/60 bg-muted/30 p-3 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Semantic results ({searchResults.length})
            </p>
            {searchResults.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                No matches. Try adjusting topic, time, or relevance filters.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {searchResults.slice(0, 5).map(({ node, score }) => {
                  const regex = new RegExp(`(${escapedTokens.join("|")})`, "gi")
                  const parts = escapedTokens.length
                    ? node.name.split(regex)
                    : [node.name]
                  return (
                    <li key={node.id} className="flex items-center justify-between gap-2">
                      <span className="text-sm text-foreground">
                        {parts.map((part, index) =>
                          tokens.includes(part.toLowerCase()) ? (
                            <mark
                              key={`${node.id}-${index}`}
                              className="rounded bg-primary/20 px-1 text-primary"
                            >
                              {part}
                            </mark>
                          ) : (
                            <span key={`${node.id}-${index}`}>{part}</span>
                          )
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {(score * 100).toFixed(0)}%
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        )}
      </div>

      {/* Graph Container */}
      <Card className="relative flex-1 overflow-hidden border bg-background">
        <ForceGraph3D
          ref={fgRef}
          graphData={graphData}
          nodeLabel="name"
          nodeAutoColorBy="group"
          nodeColor={(node: any) => {
            const score = getRelevanceScore(node as GraphNode)
            if (normalizedSearch && score < minScore) {
              return "rgba(255,255,255,0.08)"
            }
            if (normalizedSearch && score === 0) {
              return "rgba(255,255,255,0.12)"
            }
            switch (node.group) {
              case "core":
                return "#6366f1"
              case "module":
                return "#10b981"
              case "file":
                return "#f59e0b"
              case "memory":
                return "#f43f5e"
              default:
                return "#cbd5e1"
            }
          }}
          linkColor={() => 'rgba(255,255,255,0.2)'}
          backgroundColor="rgba(0,0,0,0)"
          enableNodeDrag={false}
          onNodeClick={(node: any) => {
            // Focus on node
            const distance = 40
            const distRatio = 1 + distance / Math.hypot(node.x || 0, node.y || 0, node.z || 0)

            fgRef.current?.cameraPosition(
              { x: (node.x || 0) * distRatio, y: (node.y || 0) * distRatio, z: (node.z || 0) * distRatio },
              node,
              3000
            )
          }}
        />

        {/* Overlay Info */}
        <div className="pointer-events-none absolute bottom-4 right-4 max-w-sm">
          <div className="rounded-xl border bg-background/80 p-4 text-xs text-muted-foreground backdrop-blur">
            <p className="mb-1 font-semibold text-foreground">Navigation Helper</p>
            <p>• Drag to rotate camera</p>
            <p>• Scroll to zoom</p>
            <p>• Click nodes to focus</p>
          </div>
        </div>
      </Card>
    </div>
  )
}
