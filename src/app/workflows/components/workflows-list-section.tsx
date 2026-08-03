"use client"

import { Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/empty-state"
import { exportWorkflow } from "@/lib/data-management"
import { type Workflow, type WorkflowStep } from "@/lib/store"
import { WorkflowCard, type WorkflowRunState } from "../workflow-card"

import { type SearchableWorkflow } from "./workflows-search-types"

type RunStatusState = {
  state: "idle" | "running" | "success" | "error"
  message?: string
}

type WorkflowsListSectionProps = {
  filteredWorkflows: SearchableWorkflow[]
  runStateByWorkflowId: Record<string, WorkflowRunState>
  runStatuses: Record<string, RunStatusState>
  editingWorkflowId: string | null
  onClearSearch: () => void
  onRun: (workflowId: string) => void
  onDryRun: (workflowId: string) => void
  onDelete: (workflowId: string) => void
  onDuplicate: (workflow: Workflow) => void
  onAddStep: (workflowId: string) => void
  onEditStep: (workflowId: string, step: WorkflowStep) => void
  onRemoveStep: (workflow: Workflow, stepId: string) => void
}

export function WorkflowsListSection({
  filteredWorkflows,
  runStateByWorkflowId,
  runStatuses,
  editingWorkflowId,
  onClearSearch,
  onRun,
  onDryRun,
  onDelete,
  onDuplicate,
  onAddStep,
  onEditStep,
  onRemoveStep,
}: WorkflowsListSectionProps) {
  if (filteredWorkflows.length === 0) {
    return (
      <EmptyState
        icon={Search}
        title="No workflows match this search"
        description="Try another search or clear the query."
        action={
          <Button variant="outline" className="rounded-xl" onClick={onClearSearch}>
            Clear search
          </Button>
        }
        className="min-h-[260px]"
      />
    )
  }

  return (
    <>
      {filteredWorkflows.map((workflow) => (
        <WorkflowCard
          key={workflow.id}
          workflow={workflow}
          runState={runStateByWorkflowId[workflow.id]}
          runStatus={runStatuses[workflow.id]}
          isEditing={editingWorkflowId === workflow.id}
          onRun={onRun}
          onDryRun={onDryRun}
          onDelete={onDelete}
          onExport={exportWorkflow}
          onDuplicate={onDuplicate}
          onAddStep={onAddStep}
          onEditStep={onEditStep}
          onRemoveStep={onRemoveStep}
        />
      ))}
    </>
  )
}
