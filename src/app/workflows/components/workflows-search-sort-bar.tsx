"use client"

import { Search } from "lucide-react"

import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export type WorkflowsSortKey = "name" | "createdAt" | "stepsCount"

type WorkflowsSearchSortBarProps = {
  workflowCount: number
  searchQuery: string
  onSearchQueryChange: (value: string) => void
  sortBy: WorkflowsSortKey
  onSortByChange: (value: WorkflowsSortKey) => void
}

export function WorkflowsSearchSortBar({
  workflowCount,
  searchQuery,
  onSearchQueryChange,
  sortBy,
  onSortByChange,
}: WorkflowsSearchSortBarProps) {
  if (workflowCount === 0) return null

  return (
    <div className="flex flex-col gap-4 rounded-[1.5rem] border border-border/70 bg-card/80 p-4 shadow-token-sm sm:flex-row sm:items-center">
      <div className="rounded-2xl border border-border/70 bg-background/80 px-4 py-2 text-xs text-muted-foreground shadow-token-sm">
        <span className="font-semibold text-foreground">{workflowCount}</span> workflows
      </div>
      <div className="relative flex-1">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search workflows by name or description"
          aria-label="Search workflows"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          className="h-11 rounded-2xl border-border/80 bg-background/85 pl-9 shadow-token-sm"
        />
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="workflow-sort" className="text-sm font-medium text-foreground whitespace-nowrap">Sort by</label>
        <Select value={sortBy} onValueChange={(value) => onSortByChange(value as WorkflowsSortKey)}>
          <SelectTrigger id="workflow-sort" className="h-11 w-[200px] rounded-2xl border-border/80 bg-background/85 shadow-token-sm">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="name">Name</SelectItem>
            <SelectItem value="createdAt">Date Created</SelectItem>
            <SelectItem value="stepsCount">Step Count</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
