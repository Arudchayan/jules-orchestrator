"use client"

import { Brain } from "lucide-react"

import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"

export default function MemoryPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Semantic Memory"
        description="Knowledge graph visualization for agent memory (requires a connected data source)."
      />
      <EmptyState
        icon={Brain}
        title="No memory graph"
        description="There is no semantic memory API connected yet. When ingestion is implemented, nodes and links will appear here. Until then, this page stays empty—no demo data."
      />
    </div>
  )
}
