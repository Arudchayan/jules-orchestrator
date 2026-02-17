"use client"

import { GitBranch, Play, Plus, Settings2, Trash2, Download, Upload, Sparkles, Copy, Search } from "lucide-react"
import Link from "next/link"
import { useState, useRef, useMemo } from "react"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useAppStore, type Workflow, type WorkflowStep } from "@/lib/store"
import { exportWorkflow, importWorkflow, duplicateWorkflow } from "@/lib/data-management"
import { WorkflowStepEditor } from "@/components/workflow-step-editor"
import { WorkflowCard, type WorkflowRunState } from "./workflow-card"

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
  const [validationError, setValidationError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState("")
  const [sortBy, setSortBy] = useState("updated-desc")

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

  const filteredWorkflows = useMemo(() => {
    return workflows
      .filter((workflow) => {
        const query = searchQuery.toLowerCase()
        return (
          workflow.name.toLowerCase().includes(query) ||
          (workflow.description?.toLowerCase() || "").includes(query)
        )
      })
      .sort((a, b) => {
        if (sortBy === "name") {
          return a.name.localeCompare(b.name)
        }
        if (sortBy === "createdAt") {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        }
        if (sortBy === "stepsCount") {
          return b.steps.length - a.steps.length
        }
        return 0
      })
  }, [workflows, searchQuery, sortBy])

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
    const formattedTime = now.toLocaleTimeString()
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
        description="Chain tasks together for automation"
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
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Textarea
              placeholder="Description (optional)..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setIsCreating(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={!name}>
                Create
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {workflows.length > 0 && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search workflows..."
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
          {workflows.map((workflow) => (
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
          ))}
          {filteredWorkflows.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No workflows found matching &quot;{searchQuery}&quot;
            </div>
          ) : (
            filteredWorkflows.map((workflow) => {
              const runState = runStateByWorkflowId[workflow.id]
              const status = runState?.status ?? "idle"
            const statusVariant =
              status === "success"
                ? "outline"
                : status === "error"
                ? "destructive"
                : status === "running"
                ? "secondary"
                : "secondary"

              return (
                <Card key={workflow.id} className="group hover:border-primary/50 transition-all overflow-hidden">
                  <CardContent className="p-0">
                    {runStatuses[workflow.id]?.message && (
                      <div
                        className={`px-5 py-3 text-sm border-b ${
                          runStatuses[workflow.id]?.state === "error"
                            ? "border-destructive/30 text-destructive bg-destructive/10"
                            : runStatuses[workflow.id]?.state === "success"
                            ? "border-emerald-500/30 text-emerald-500 bg-emerald-500/10"
                            : "border-border text-muted-foreground bg-muted/5"
                        }`}
                      >
                        {runStatuses[workflow.id]?.message}
                      </div>
                    )}
                    <div className="p-5 flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                        <GitBranch className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium">{workflow.name}</h3>
                          <Badge variant={statusVariant}>
                            {status === "idle" ? "Idle" : status}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {workflow.steps.length} steps
                          {runState?.lastRunAt
                            ? ` · Last run ${new Date(runState.lastRunAt).toLocaleTimeString()}`
                            : ""}
                        </p>
                        <PresenceAvatars seed={workflow.id} max={3} className="mt-2" />
                        {runState?.lastNotification && (
                          <p className="text-xs text-muted-foreground/80">
                            Notification: {runState.lastNotification}
                          </p>
                        )}
                        {runState?.lastSessionId && (
                          <p className="text-xs text-muted-foreground/80">
                            Session: {runState.lastSessionId}
                          </p>
                        )}
                        {runState?.error && (
                          <p className="text-xs text-destructive">{runState.error}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-foreground"
                        aria-label="Export workflow"
                        onClick={() => exportWorkflow(workflow)}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-foreground"
                        aria-label="Duplicate workflow"
                        onClick={() => {
                          const result = duplicateWorkflow(workflow)
                          if (result.success) {
                            toast.success(result.message)
                          } else {
                            toast.error(result.message)
                          }
                        }}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        aria-label="Delete workflow"
                        onClick={() => setDeletingWorkflowId(workflow.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <Button asChild variant="outline" size="sm" aria-label="Open visual editor">
                        <Link href={`/workflows/${workflow.id}`}>
                          <Settings2 className="mr-2 h-4 w-4" />
                          Visual Editor
                        </Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label="Simulate workflow"
                        onClick={() => handleSimulateWorkflow(workflow.id)}
                      >
                        <Sparkles className="mr-2 h-4 w-4" />
                        Simulate
                      </Button>
                      <Button
                        size="sm"
                        aria-label="Run workflow"
                        onClick={() => handleRunWorkflow(workflow.id)}
                        disabled={runStatuses[workflow.id]?.state === "running"}
                      >
                        {runStatuses[workflow.id]?.state === "running" ? (
                          <Spinner className="mr-2 h-4 w-4" />
                        ) : (
                          <Play className="mr-2 h-4 w-4" />
                        )}
                        {runStatuses[workflow.id]?.state === "running" ? "Running..." : "Run"}
                      </Button>
                    </div>
                  </div>

                  {simulatedOutputByWorkflowId[workflow.id]?.lines && (
                    <div className="px-5 pb-5 border-t bg-muted/10">
                      <div className="flex items-center justify-between py-4">
                        <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                          Simulated Output
                        </h4>
                        <span className="text-xs text-muted-foreground">
                          {new Date(simulatedOutputByWorkflowId[workflow.id].finishedAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="rounded-lg border bg-background/80 p-3 text-xs font-mono text-muted-foreground whitespace-pre-wrap">
                        {simulatedOutputByWorkflowId[workflow.id].lines.join("\n")}
                      </div>
                    </div>
                  )}

                    {editingWorkflowId === workflow.id && (
                      <div className="px-5 pb-5 border-t bg-muted/20 animate-in slide-in-from-top-4 duration-200">
                        <div className="flex items-center justify-between py-4">
                          <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Steps</h4>
                          <Button size="sm" variant="outline" onClick={() => handleAddStep(workflow.id)}>
                            <Plus className="mr-2 h-3.5 w-3.5" />
                            Add Step
                          </Button>
                        </div>

                        <div className="space-y-2">
                          {workflow.steps.length > 0 ? (
                            workflow.steps.map((step, idx) => (
                              <div key={step.id} className="flex items-center gap-4 p-3 rounded-lg border bg-card group/step">
                                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                                  {idx + 1}
                                </div>
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium text-sm capitalize">{step.type}</span>
                                    <Badge variant="secondary" className="text-[10px] py-0">
                                      ID: {step.id.slice(0, 8)}
                                    </Badge>
                                  </div>
                                </div>
                                <div className="flex gap-1 opacity-0 group-hover/step:opacity-100 transition-opacity">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    aria-label="Edit step"
                                    onClick={() => {
                                      setEditingWorkflowId(workflow.id)
                                      setEditingStep(step)
                                    }}
                                  >
                                    <Settings2 className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-destructive hover:text-destructive"
                                    aria-label="Delete step"
                                    onClick={() => handleRemoveStep(workflow.id, step.id)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="text-center py-8 border-2 border-dashed rounded-xl">
                              <p className="text-sm text-muted-foreground">No steps defined yet</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })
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
