"use client"

import { GitBranch, Plus } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"

import { WorkflowsCreateCard } from "./components/workflows-create-card"
import { WorkflowsDeleteDialog } from "./components/workflows-delete-dialog"
import { WorkflowsHeaderActions } from "./components/workflows-header-actions"
import { WorkflowsListSection } from "./components/workflows-list-section"
import { WorkflowsSearchSortBar } from "./components/workflows-search-sort-bar"
import { WorkflowsStatsSection } from "./components/workflows-stats-section"
import { WorkflowsStepEditorDialog } from "./components/workflows-step-editor-dialog"
import { useWorkflowsPage } from "./use-workflows-page"

export default function WorkflowsPage() {
  const { workflows, isCreating, setIsCreating, name, setName, description, setDescription, searchQuery, setSearchQuery, sortBy, setSortBy, editingWorkflowId, deletingWorkflowId, setDeletingWorkflowId, editingStep, setEditingStep, validationError, setValidationError, runStateByWorkflowId, runStatuses, simulatedOutputByWorkflowId, fileInputRef, filteredWorkflows, runningWorkflowCount, automatedWorkflowCount, handleImportClick, handleBulkExport, handleFileChange, handleCreate, handleAddStep, handleSaveStep, handleRemoveStep, handleEditStepInline, handleRunWorkflow, handleSimulateWorkflow, handleDuplicate, handleDeleteRequest, handleConfirmDelete } = useWorkflowsPage()
  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader title="Workflows" eyebrow="Automation">
        <WorkflowsHeaderActions
          fileInputRef={fileInputRef}
          onImportClick={handleImportClick}
          onFileChange={handleFileChange}
          onNewWorkflow={() => setIsCreating(true)}
          onExportAll={handleBulkExport}
          hasWorkflows={workflows.length > 0}
        />
      </PageHeader>

      <WorkflowsStatsSection
        totalCount={workflows.length}
        configuredCount={automatedWorkflowCount}
        runningCount={runningWorkflowCount}
      />

      {isCreating && (
        <WorkflowsCreateCard
          name={name}
          description={description}
          onNameChange={setName}
          onDescriptionChange={setDescription}
          onCancel={() => setIsCreating(false)}
          onCreate={handleCreate}
        />
      )}

      <WorkflowsSearchSortBar
        workflowCount={workflows.length}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        sortBy={sortBy}
        onSortByChange={setSortBy}
      />

      {workflows.length > 0 ? (
        <WorkflowsListSection
          filteredWorkflows={filteredWorkflows}
          runStateByWorkflowId={runStateByWorkflowId}
          runStatuses={runStatuses}
          simulatedOutputByWorkflowId={simulatedOutputByWorkflowId}
          editingWorkflowId={editingWorkflowId}
          onClearSearch={() => setSearchQuery("")}
          onRun={handleRunWorkflow}
          onSimulate={handleSimulateWorkflow}
          onDelete={handleDeleteRequest}
          onDuplicate={handleDuplicate}
          onAddStep={handleAddStep}
          onEditStep={handleEditStepInline}
          onRemoveStep={handleRemoveStep}
        />
      ) : !isCreating ? (
        <EmptyState
          icon={GitBranch}
          title="No workflows yet"
          description="Chain Jules sessions with conditions, delays, and notifications."
          action={
            <Button className="rounded-xl" onClick={() => setIsCreating(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Your First Workflow
            </Button>
          }
        />
      ) : null}

      <WorkflowsDeleteDialog
        open={!!deletingWorkflowId}
        onOpenChange={(open) => !open && setDeletingWorkflowId(null)}
        onCancel={() => setDeletingWorkflowId(null)}
        onConfirmDelete={handleConfirmDelete}
      />

      <WorkflowsStepEditorDialog
        editingStep={editingStep}
        validationError={validationError}
        onOpenChange={(open) => {
          if (!open) {
            setEditingStep(null)
            setValidationError(null)
          }
        }}
        onStepChange={(step) => {
          setValidationError(null)
          setEditingStep((s) => ({ ...s, ...step }))
        }}
        onSave={handleSaveStep}
        onCancel={() => {
          setEditingStep(null)
          setValidationError(null)
        }}
      />
    </div>
  )
}
