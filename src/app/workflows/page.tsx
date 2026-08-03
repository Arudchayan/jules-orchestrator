"use client"

import Link from "next/link"
import { GitBranch, History, Plus } from "lucide-react"
import { useState, useRef, useMemo, useCallback, type ChangeEvent } from "react"
import { toast } from "sonner"
import { useShallow } from "zustand/react/shallow"

import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { useAppStore, type Workflow, type WorkflowStep } from "@/lib/store"
import { importWorkflow, importWorkflowsFromArray, duplicateWorkflow } from "@/lib/data-management"
import { logger } from "@/lib/client-logger"
import { estimateWorkflowRunSeconds, formatWorkflowRunEstimate } from "@/modules/automation/pre-run-estimate"

import { WorkflowsCreateCard } from "./components/workflows-create-card"
import { WorkflowsDeleteDialog } from "./components/workflows-delete-dialog"
import { WorkflowsHeaderActions } from "./components/workflows-header-actions"
import { WorkflowsListSection } from "./components/workflows-list-section"
import { WorkflowsSearchSortBar, type WorkflowsSortKey } from "./components/workflows-search-sort-bar"
import { type SearchableWorkflow } from "./components/workflows-search-types"
import { WorkflowsStatsSection } from "./components/workflows-stats-section"
import { WorkflowsStepEditorDialog } from "./components/workflows-step-editor-dialog"
import type { WorkflowRunState } from "./workflow-card"

export default function WorkflowsPage() {
  const { workflows, addWorkflow, setWorkflows, updateWorkflow, removeWorkflow } =
    useAppStore(
      useShallow((state) => ({
        workflows: state.workflows,
        addWorkflow: state.addWorkflow,
        setWorkflows: state.setWorkflows,
        updateWorkflow: state.updateWorkflow,
        removeWorkflow: state.removeWorkflow,
      })),
    )

  const [isCreating, setIsCreating] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [sortBy, setSortBy] = useState<WorkflowsSortKey>("name")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [validationError, setValidationError] = useState<string | null>(null)

  const [editingWorkflowId, setEditingWorkflowId] = useState<string | null>(null)
  const [deletingWorkflowId, setDeletingWorkflowId] = useState<string | null>(null)
  const [editingStep, setEditingStep] = useState<Partial<WorkflowStep> | null>(null)
  const [runStateByWorkflowId, setRunStateByWorkflowId] = useState<Record<string, WorkflowRunState>>({})
  const [runStatuses, setRunStatuses] = useState<
    Record<string, { state: "idle" | "running" | "success" | "error"; message?: string }>
  >({})
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleBulkExport = () => {
    if (!workflows.length) return
    const blob = new Blob([JSON.stringify(workflows, null, 2)], {
      type: "application/x-yaml",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "workflows.yaml"
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) {
      if (e.target) e.target.value = ""
      return
    }

    try {
      const text = await file.text()

      try {
        const parsed = JSON.parse(text)
        if (Array.isArray(parsed)) {
          const result = importWorkflowsFromArray(parsed)
          if (result.success) {
            setWorkflows([...workflows, ...result.workflows])
            toast.success(result.message)
          } else {
            toast.error(result.message)
          }
          if (e.target) e.target.value = ""
          return
        }
      } catch {
        // Fallback to single import error handling
      }

      const result = importWorkflow(text)

      if (result.success) {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      logger.error(error, "Failed to read workflow file")
      toast.error("Failed to read workflow file")
    } finally {
      if (e.target) e.target.value = ""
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
      type: "create_session",
      config: {},
    })
  }, [])

  const handleSaveStep = () => {
    if (!editingWorkflowId || !editingStep || !editingStep.id) return

    let workflow;
    for (const w of workflows) {
      if (w.id === editingWorkflowId) {
        workflow = w;
        break;
      }
    }
    if (!workflow) return

    if (editingStep.type === "condition") {
      const left = String(editingStep.config?.left ?? "").trim()
      const operator = String(editingStep.config?.operator ?? "truthy")

      if (!left) {
        setValidationError("Left value is required.")
        return
      }

      if (operator !== "truthy") {
        const right = String(editingStep.config?.right ?? "").trim()
        if (!right) {
          setValidationError("Right value is required for this operator.")
          return
        }
      }
    }

    setValidationError(null)
    const steps = [...workflow.steps]

    let existingIndex = -1;
    for (let i = 0; i < steps.length; i++) {
      if (steps[i].id === editingStep.id) {
        existingIndex = i;
        break;
      }
    }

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
      const workflow = workflows.find((item) => item.id === workflowId)
      const estimate = workflow
        ? formatWorkflowRunEstimate(estimateWorkflowRunSeconds(workflow.steps))
        : "runtime estimate unavailable"
      setRunStateByWorkflowId((prev) => ({
        ...prev,
        [workflowId]: { status: "running" },
      }))
      setRunStatuses((prev) => ({
        ...prev,
        [workflowId]: { state: "running", message: `Starting workflow (${estimate})...` },
      }))

      try {
        const response = await fetch(`/api/automation/workflows/${workflowId}/runs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trigger: "manual",
            payload: { source: "workflows-page" },
          }),
        })
        const data = (await response.json().catch(() => ({}))) as {
          run?: { id?: string; status?: string; startedAt?: string }
          error?: string
        }
        if (!response.ok || !data.run) {
          throw new Error(data.error ?? "Failed to create workflow run.")
        }
        const run = data.run

        setRunStateByWorkflowId((prev) => ({
          ...prev,
          [workflowId]: {
            status: "success",
            lastRunAt: run.startedAt ?? new Date().toISOString(),
          },
        }))
        setRunStatuses((prev) => ({
          ...prev,
          [workflowId]: {
            state: "success",
            message: `Durable run ${run.id ?? "created"} queued.`,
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
    [workflows],
  )

  const handleDryRunWorkflow = useCallback(async (workflowId: string) => {
    setRunStatuses((prev) => ({
      ...prev,
      [workflowId]: { state: "running", message: "Validating workflow graph..." },
    }))

    try {
      const response = await fetch(`/api/automation/workflows/${workflowId}/dry-run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: { source: "workflows-page" } }),
      })
      const data = (await response.json().catch(() => ({}))) as {
        dryRun?: { valid: boolean; stepCount: number; errors: string[] }
        error?: string
      }
      if (!response.ok || !data.dryRun?.valid) {
        throw new Error(data.dryRun?.errors.join("; ") || data.error || "Dry run failed.")
      }
      const dryRun = data.dryRun
      setRunStatuses((prev) => ({
        ...prev,
        [workflowId]: {
          state: "success",
          message: `Dry run passed: ${dryRun.stepCount} step${dryRun.stepCount === 1 ? "" : "s"} validated.`,
        },
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : "Dry run failed."
      setRunStatuses((prev) => ({
        ...prev,
        [workflowId]: { state: "error", message },
      }))
    }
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

  const runningWorkflowCount = useMemo(() => {
    let count = 0
    for (const status of Object.values(runStatuses)) {
      if (status.state === "running") {
        count++
      }
    }
    return count
  }, [runStatuses])

  const automatedWorkflowCount = useMemo(() => {
    let count = 0
    for (const workflow of workflows) {
      if (workflow.steps.length > 0) {
        count++
      }
    }
    return count
  }, [workflows])

  const handleConfirmDelete = () => {
    if (deletingWorkflowId) {
      removeWorkflow(deletingWorkflowId)
      setDeletingWorkflowId(null)
    }
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader title="Workflows" eyebrow="Automation">
        <Button asChild variant="outline" size="sm" className="rounded-xl">
          <Link href="/automation/runs">
            <History className="mr-2 h-4 w-4" />
            Run History
          </Link>
        </Button>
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

      {workflows.length > 0 && (
        <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-sm text-amber-950 shadow-token-sm dark:border-amber-900/70 dark:bg-amber-950/25 dark:text-amber-100">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="font-semibold">Durable Prisma automation required</p>
              <p className="mt-1 text-amber-900/85 dark:text-amber-100/80">
                Local workflow definitions can be edited here, but Run and Dry run use the Prisma automation API only so execution history remains durable.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="w-fit rounded-xl border-amber-300 bg-background/70">
              <Link href="/automation/runs">Review durable runs</Link>
            </Button>
          </div>
        </div>
      )}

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
        <div className="space-y-5">
          <WorkflowsListSection
            filteredWorkflows={filteredWorkflows}
            runStateByWorkflowId={runStateByWorkflowId}
            runStatuses={runStatuses}
            editingWorkflowId={editingWorkflowId}
            onClearSearch={() => setSearchQuery("")}
            onRun={handleRunWorkflow}
            onDryRun={handleDryRunWorkflow}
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
