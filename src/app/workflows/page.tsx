"use client"

import { GitBranch, Plus } from "lucide-react"
import { useState, useRef, useMemo, useCallback, type ChangeEvent } from "react"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { useAppStore, type Workflow, type WorkflowStep } from "@/lib/store"
import { importWorkflow, duplicateWorkflow } from "@/lib/data-management"

import { WorkflowsCreateCard } from "./components/workflows-create-card"
import { WorkflowsDeleteDialog } from "./components/workflows-delete-dialog"
import { WorkflowsHeaderActions } from "./components/workflows-header-actions"
import { WorkflowsListSection } from "./components/workflows-list-section"
import { WorkflowsSearchSortBar, type WorkflowsSortKey } from "./components/workflows-search-sort-bar"
import { type SearchableWorkflow } from "./components/workflows-search-types"
import { WorkflowsStatsSection } from "./components/workflows-stats-section"
import { WorkflowsStepEditorDialog } from "./components/workflows-step-editor-dialog"
import type { WorkflowRunState } from "./workflow-card"
import { getApiErrorMessage, workflowsTimeFormatter } from "./workflows-page-utils"

export default function WorkflowsPage() {
  const workflows = useAppStore((state) => state.workflows)
  const addWorkflow = useAppStore((state) => state.addWorkflow)
  const setWorkflows = useAppStore((state) => state.setWorkflows)
  const updateWorkflow = useAppStore((state) => state.updateWorkflow)
  const removeWorkflow = useAppStore((state) => state.removeWorkflow)
  const runWorkflow = useAppStore((state) => state.runWorkflow)

  const [isCreating, setIsCreating] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [sortBy, setSortBy] = useState<WorkflowsSortKey>("name")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  const [editingWorkflowId, setEditingWorkflowId] = useState<string | null>(null)
  const [deletingWorkflowId, setDeletingWorkflowId] = useState<string | null>(null)
  const [editingStep, setEditingStep] = useState<Partial<WorkflowStep> | null>(null)
  const [runStateByWorkflowId, setRunStateByWorkflowId] = useState<Record<string, WorkflowRunState>>({})
  const [runStatuses, setRunStatuses] = useState<
    Record<string, { state: "idle" | "running" | "success" | "error"; message?: string }>
  >({})
  const [simulatedOutputByWorkflowId, setSimulatedOutputByWorkflowId] = useState<
    Record<string, { lines: string[]; finishedAt: string }>
  >({})

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleBulkExport = () => {
    if (!workflows.length) return
    const blob = new Blob([JSON.stringify(workflows, null, 2)], {
      type: "application/json",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "workflows.json"
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()

      try {
        const parsed = JSON.parse(text)
        if (Array.isArray(parsed)) {
          const validWorkflows = parsed
            .filter(
              (w) =>
                typeof w === "object" &&
                w !== null &&
                typeof w.name === "string" &&
                Array.isArray(w.steps)
            )
            .map((workflow) => {
              const newWorkflowId = crypto.randomUUID()
              const stepIdMap = new Map<string, string>(
                workflow.steps.map((step: WorkflowStep) => [step.id, crypto.randomUUID()])
              )

              const newSteps = workflow.steps.map((step: WorkflowStep) => ({
                ...step,
                id: stepIdMap.get(step.id)!,
                nextStepId: step.nextStepId
                  ? stepIdMap.get(step.nextStepId) || step.nextStepId
                  : undefined,
                conditionTrueStepId: step.conditionTrueStepId
                  ? stepIdMap.get(step.conditionTrueStepId) || step.conditionTrueStepId
                  : undefined,
                conditionFalseStepId: step.conditionFalseStepId
                  ? stepIdMap.get(step.conditionFalseStepId) || step.conditionFalseStepId
                  : undefined,
              }))

              return {
                ...workflow,
                id: newWorkflowId,
                name: `${workflow.name} (Imported)`,
                steps: newSteps,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              }
            })

          if (validWorkflows.length > 0) {
            setWorkflows([...workflows, ...validWorkflows])
            toast.success(`Imported ${validWorkflows.length} workflows`)
          } else {
            toast.error("No valid workflows found in array.")
          }
          if (e.target) e.target.value = ""
          return
        }
      } catch (err) {
        // Fallback to single import error handling
      }

      const result = importWorkflow(text)

      if (result.success) {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      console.error(error)
      toast.error("Failed to read workflow file")
    } finally {
      if (e.target) e.target.value = ""
    }
  }

  const handleGenerate = async () => {
    if (!description.trim()) return

    setIsGenerating(true)
    try {
      const response = await fetch("/api/workflows/nlp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
        }),
      })

      if (!response.ok) {
        throw new Error(await getApiErrorMessage(response, "Failed to generate workflow"))
      }

      const data = await response.json()

      if (data.success && data.workflow) {
        const generatedWorkflow = data.workflow
        const finalName = name.trim() || generatedWorkflow.name

        const newWorkflow: Workflow = {
          id: crypto.randomUUID(),
          name: finalName,
          description: description.trim(),
          steps: generatedWorkflow.steps,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }

        addWorkflow(newWorkflow)
        setName("")
        setDescription("")
        setIsCreating(false)
        toast.success("Workflow generated successfully!")
      }
    } catch (error) {
      console.error(error)
      toast.error(error instanceof Error ? error.message : "Failed to generate workflow")
    } finally {
      setIsGenerating(false)
    }
  }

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

  const handleCreate = () => {
    if (!name) return
    const newWorkflow: Workflow = {
      id: crypto.randomUUID(),
      name,
      description,
      steps: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    addWorkflow(newWorkflow)
    setName("")
    setDescription("")
    setIsCreating(false)
  }

  const handleAddStep = useCallback((workflowId: string) => {
    setEditingWorkflowId(workflowId)
    setValidationError(null)
    setEditingStep({
      id: crypto.randomUUID(),
      type: "session",
      config: {},
    })
  }, [])

  const handleSaveStep = () => {
    if (!editingWorkflowId || !editingStep || !editingStep.id) return
    const workflow = workflows.find((w) => w.id === editingWorkflowId)
    if (!workflow) return

    if (editingStep.type === "condition") {
      const condition = String(editingStep.config?.condition ?? "").trim()
      if (!condition) {
        setValidationError("Condition expression is required.")
        return
      }
    }

    setValidationError(null)
    const steps = [...workflow.steps]
    const existingIndex = steps.findIndex((s) => s.id === editingStep.id)

    if (existingIndex >= 0) {
      steps[existingIndex] = editingStep as WorkflowStep
    } else {
      steps.push(editingStep as WorkflowStep)
    }

    updateWorkflow(editingWorkflowId, {
      steps,
      updatedAt: new Date().toISOString(),
    })
    setEditingStep(null)
  }

  const handleRemoveStep = useCallback(
    (workflow: Workflow, stepId: string) => {
      updateWorkflow(workflow.id, {
        steps: workflow.steps.filter((s) => s.id !== stepId),
        updatedAt: new Date().toISOString(),
      })
    },
    [updateWorkflow],
  )

  const handleEditStepInline = useCallback((workflowId: string, step: WorkflowStep) => {
    setEditingWorkflowId(workflowId)
    setEditingStep(step)
  }, [])

  const handleRunWorkflow = useCallback(
    async (workflowId: string) => {
      setRunStateByWorkflowId((prev) => ({
        ...prev,
        [workflowId]: { status: "running" },
      }))
      setRunStatuses((prev) => ({
        ...prev,
        [workflowId]: { state: "running", message: "Starting workflow..." },
      }))

      try {
        const result = await runWorkflow(workflowId)
        const baseMessage = `Started ${result.sessionIds.length} session${result.sessionIds.length === 1 ? "" : "s"}.`
        const skippedMessage =
          result.skippedSteps.length > 0
            ? ` Skipped ${result.skippedSteps.length} step${result.skippedSteps.length === 1 ? "" : "s"}.`
            : ""

        setRunStateByWorkflowId((prev) => ({
          ...prev,
          [workflowId]: {
            status: "success",
            lastRunAt: new Date().toISOString(),
            lastSessionId: result.sessionIds[result.sessionIds.length - 1],
          },
        }))
        setRunStatuses((prev) => ({
          ...prev,
          [workflowId]: {
            state: "success",
            message: `${baseMessage}${skippedMessage}`,
          },
        }))
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to run workflow."
        setRunStateByWorkflowId((prev) => ({
          ...prev,
          [workflowId]: {
            status: "error",
            lastRunAt: new Date().toISOString(),
            error: message,
          },
        }))
        setRunStatuses((prev) => ({
          ...prev,
          [workflowId]: { state: "error", message },
        }))
      }
    },
    [runWorkflow],
  )

  const handleSimulateWorkflow = useCallback((workflow: Workflow) => {
    const now = new Date()
    const formattedTime = workflowsTimeFormatter.format(now)
    const lines =
      workflow.steps.length > 0
        ? workflow.steps.map((step, index) => {
            const label = step.type.replace(/_/g, " ")
            return `[${formattedTime}] Step ${index + 1}: ${label} ✓`
          })
        : [`[${formattedTime}] No steps defined. Nothing to simulate.`]

    setRunStateByWorkflowId((prev) => ({
      ...prev,
      [workflow.id]: {
        status: "success",
        lastRunAt: now.toISOString(),
        lastNotification: "Simulation complete",
      },
    }))
    setRunStatuses((prev) => ({
      ...prev,
      [workflow.id]: {
        state: "success",
        message: `Simulation finished. ${workflow.steps.length} step${workflow.steps.length === 1 ? "" : "s"} processed.`,
      },
    }))
    setSimulatedOutputByWorkflowId((prev) => ({
      ...prev,
      [workflow.id]: {
        lines,
        finishedAt: now.toISOString(),
      },
    }))
  }, [])

  const handleDuplicate = useCallback((workflow: Workflow) => {
    const result = duplicateWorkflow(workflow)
    if (result.success) {
      toast.success(result.message)
    } else {
      toast.error(result.message)
    }
  }, [])

  const handleDeleteRequest = useCallback((workflowId: string) => {
    setDeletingWorkflowId(workflowId)
  }, [])

  const runningWorkflowCount = Object.values(runStatuses).filter(
    (status) => status.state === "running",
  ).length

  const automatedWorkflowCount = useMemo(() => {
    let count = 0;
    for (const workflow of workflows) {
      if (workflow.steps.length > 0) count++;
    }
    return count;
  }, [workflows]);

  const handleConfirmDelete = () => {
    if (deletingWorkflowId) {
      removeWorkflow(deletingWorkflowId)
      setDeletingWorkflowId(null)
    }
  }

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
          isGenerating={isGenerating}
          onNameChange={setName}
          onDescriptionChange={setDescription}
          onGenerate={handleGenerate}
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
        <div className="space-y-5">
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
        </div>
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
