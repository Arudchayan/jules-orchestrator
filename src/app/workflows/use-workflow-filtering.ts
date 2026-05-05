import { useMemo, useState } from "react"
import { type Workflow } from "@/lib/store"
import type { WorkflowsSortKey } from "./components/workflows-search-sort-bar"
import type { SearchableWorkflow } from "./components/workflows-search-types"

export function useWorkflowFiltering(workflows: Workflow[]) {
  const [searchQuery, setSearchQuery] = useState("")
  const [sortBy, setSortBy] = useState<WorkflowsSortKey>("name")

  const searchableWorkflows: SearchableWorkflow[] = useMemo(() => {
    return workflows.map((workflow) => ({
      ...workflow,
      _searchIndex: (workflow.name + " " + (workflow.description || "")).toLowerCase(),
      _updatedAtMs: Date.parse(workflow.updatedAt),
    }))
  }, [workflows])

  const filteredWorkflows = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableWorkflows
      .filter((workflow) => workflow._searchIndex.includes(query))
      .sort((a, b) => {
        if (sortBy === "name") {
          return a.name.localeCompare(b.name)
        }
        if (sortBy === "createdAt") {
          return b._updatedAtMs - a._updatedAtMs
        }
        if (sortBy === "stepsCount") {
          return b.steps.length - a.steps.length
        }
        return 0
      })
  }, [searchableWorkflows, searchQuery, sortBy])

  return {
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    searchableWorkflows,
    filteredWorkflows,
  }
}
