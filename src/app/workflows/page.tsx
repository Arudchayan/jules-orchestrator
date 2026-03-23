"use client"

import { GitBranch, Plus, Upload, Search, Sparkles } from "lucide-react"
import { useState, useRef, useMemo, useCallback } from "react"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useAppStore, type Workflow, type WorkflowStep } from "@/lib/store"
import { exportWorkflow, importWorkflow, duplicateWorkflow } from "@/lib/data-management"
import { WorkflowStepEditor } from "@/components/workflow-step-editor"
import { WorkflowCard, type WorkflowRunState } from "./workflow-card"

// Optimization: Shared formatters to prevent parsing locale on render
const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
})

async function getApiErrorMessage(response: Response, fallback: string) {
  try {
    const payload = (await response.json()) as { error?: string; message?: string }
    return payload.error || payload.message || fallback
  } catch {
    return fallback
  }
}

export default function WorkflowsPage() {
  const workflows = useAppStore((state) => state.workflows)
  const addWorkflow = useAppStore((state) => state.addWorkflow)
  const updateWorkflow = useAppStore((state) => state.updateWorkflow)
  const removeWorkflow = useAppStore((state) => state.removeWorkflow)
  const runWorkflow = useAppStore((state) => state.runWorkflow)

  const [isCreating, setIsCreating] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [sortBy, setSortBy] = useState<"name" | "createdAt" | "stepsCount">("name")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  const [editingWorkflowId, setEditingWorkflowId] = useState<string | null>(null)
  const [deletingWorkflowId, setDeletingWorkflowId] = useState<string | null>(null)
  const [editingStep, setEditingStep] = useState<Partial<WorkflowStep> | null>(null)
  const [runStateByWorkflowId, setRunStateByWorkflowId] = useState<
    Record<string, WorkflowRunState>
  >({})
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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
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
      // Reset input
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

  type SearchableWorkflow = Workflow & { _searchIndex: string, _updatedAtMs: number }
  const searchableWorkflows: SearchableWorkflow[] = useMemo(() => {
    return workflows.map((workflow) => ({
      ...workflow,
      _searchIndex: (workflow.name + " " + (workflow.description || "")).toLowerCase(),
      _updatedAtMs: Date.parse(workflow.updatedAt)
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
          // Optimization: Use string comparison for ISO dates to avoid expensive Date parsing
          // Benchmark: ~25x faster than new Date().getTime()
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

  const handleRemoveStep = useCallback((workflow: Workflow, stepId: string) => {
    updateWorkflow(workflow.id, {
      steps: workflow.steps.filter((s) => s.id !== stepId),
      updatedAt: new Date().toISOString(),
    })
  }, [updateWorkflow])

  const handleEditStepInline = useCallback((workflowId: string, step: WorkflowStep) => {
    setEditingWorkflowId(workflowId)
    setEditingStep(step)
  }, [])

  const handleRunWorkflow = useCallback(async (workflowId: string) => {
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
      const message =
        error instanceof Error ? error.message : "Failed to run workflow."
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
  }, [runWorkflow])

  const handleSimulateWorkflow = useCallback((workflow: Workflow) => {
    const now = new Date()
    const formattedTime = timeFormatter.format(now)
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

  return (
    <div className="flex flex-col gap-6 p-0">
      {/* Header */}
      <PageHeader
        title="Workflows"
        description="Build and run repeatable automation flows with clear step-level controls."
      >
        <div className="flex gap-2">
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept=".json"
            onChange={handleFileChange}
          />
          <Button variant="outline" onClick={handleImportClick}>
            <Upload className="mr-2 h-4 w-4" />
            Import
          </Button>
          <Button onClick={() => setIsCreating(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Workflow
          </Button>
        </div>
      </PageHeader>

      {/* Create Form */}
      {isCreating && (
        <Card className="border-primary/50">
          <CardHeader>
            <CardTitle>Create Workflow</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="Workflow name..."
              aria-label="Workflow name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Textarea
              placeholder="Description (optional)..."
              aria-label="Workflow description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[100px]"
            />
            <div className="flex flex-col gap-4 sm:flex-row sm:justify-between">
              <Button
                variant="secondary"
                onClick={handleGenerate}
                disabled={!description.trim() || isGenerating}
                className="w-full sm:w-auto"
              >
                {isGenerating ? (
                  <Spinner className="mr-2 h-4 w-4" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" />
                )}
                Generate with AI
              </Button>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setIsCreating(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreate} disabled={!name}>
                  Create
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {workflows.length > 0 && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="rounded-lg border bg-card/70 px-3 py-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{workflows.length}</span> workflows
          </div>
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search workflows..."
              aria-label="Search workflows"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 w-full md:w-[300px]"
            />
          </div>
          <Select
            value={sortBy}
            onValueChange={(value) =>
              setSortBy(value as "name" | "createdAt" | "stepsCount")
            }
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="createdAt">Date Created</SelectItem>
              <SelectItem value="stepsCount">Step Count</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Workflows List */}
      {workflows.length > 0 ? (
        <div className="space-y-4">
          {filteredWorkflows.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No workflows found matching &quot;{searchQuery}&quot;
            </div>
          ) : (
            filteredWorkflows.map((workflow) => (
              <WorkflowCard
                key={workflow.id}
                workflow={workflow}
                runState={runStateByWorkflowId[workflow.id]}
                runStatus={runStatuses[workflow.id]}
                simulatedOutput={simulatedOutputByWorkflowId[workflow.id]}
                isEditing={editingWorkflowId === workflow.id}
                onRun={handleRunWorkflow}
                onSimulate={handleSimulateWorkflow}
                onDelete={handleDeleteRequest}
                onExport={exportWorkflow}
                onDuplicate={handleDuplicate}
                onAddStep={handleAddStep}
                onEditStep={handleEditStepInline}
                onRemoveStep={handleRemoveStep}
              />
            ))
          )}
        </div>
      ) : !isCreating ? (
         <EmptyState
            icon={GitBranch}
            title="No workflows yet"
            description="Create workflows to chain multiple Jules sessions together with conditional logic, delays, and notifications."
            action={
               <Button onClick={() => setIsCreating(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Your First Workflow
              </Button>
            }
          />
      ) : null}

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deletingWorkflowId}
        onOpenChange={(open) => !open && setDeletingWorkflowId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Workflow?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the workflow and all its steps.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingWorkflowId(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deletingWorkflowId) {
                  removeWorkflow(deletingWorkflowId)
                  setDeletingWorkflowId(null)
                }
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Step Editor Dialog */}
      <Dialog open={!!editingStep} onOpenChange={(open) => {
          if (!open) {
              setEditingStep(null)
              setValidationError(null)
          }
      }}>
        <DialogContent className="max-w-xl">
            <DialogHeader>
                <DialogTitle>{editingStep && (editingStep.id ? "Edit Step" : "Add Step") || ""}</DialogTitle>
                <DialogDescription className="sr-only">Form to add or edit a workflow step.</DialogDescription>
            </DialogHeader>
            {editingStep && (
              <WorkflowStepEditor
                step={editingStep}
                onChange={(step) => {
                  setValidationError(null)
                  setEditingStep((s) => ({ ...s, ...step }))
                }}
                onSave={handleSaveStep}
                onCancel={() => {
                  setEditingStep(null)
                  setValidationError(null)
                }}
                validationError={validationError}
              />
            )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
