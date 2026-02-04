"use client"

import { GitBranch, Play, Plus, Settings2, Trash2, Download, Upload } from "lucide-react"
import Link from "next/link"
import { useState, useRef } from "react"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
import { Badge } from "@/components/ui/badge"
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
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useAppStore, type Workflow, type WorkflowStep } from "@/lib/store"
import { exportWorkflow, importWorkflow } from "@/lib/data-management"

type WorkflowRunState = {
  status: "idle" | "running" | "success" | "error"
  lastRunAt?: string
  lastSessionId?: string
  lastNotification?: string
  error?: string
}

export default function WorkflowsPage() {
  const { workflows, addWorkflow, updateWorkflow, removeWorkflow, runWorkflow } = useAppStore()
  const [isCreating, setIsCreating] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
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
      e.target.value = ""
    }
  }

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

  const handleAddStep = (workflowId: string) => {
    setEditingWorkflowId(workflowId)
    setValidationError(null)
    setEditingStep({
      id: crypto.randomUUID(),
      type: "session",
      config: {},
    })
  }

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

  const handleRemoveStep = (workflowId: string, stepId: string) => {
    const workflow = workflows.find((w) => w.id === workflowId)
    if (!workflow) return

    updateWorkflow(workflowId, {
      steps: workflow.steps.filter((s) => s.id !== stepId),
      updatedAt: new Date().toISOString(),
    })
  }

  const handleRunWorkflow = async (workflowId: string) => {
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
  }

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

      {/* Workflows List */}
      {workflows.length > 0 ? (
        <div className="space-y-4">
          {workflows.map((workflow) => {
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
                        className="text-destructive hover:text-destructive"
                        aria-label="Delete workflow"
                        onClick={() => setDeletingWorkflowId(workflow.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <Link href={`/workflows/${workflow.id}`}>
                        <Button variant="outline" size="sm" aria-label="Open visual editor">
                          <Settings2 className="mr-2 h-4 w-4" />
                          Visual Editor
                        </Button>
                      </Link>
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
          })}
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
            <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Step Type</label>
              <select
                value={editingStep?.type}
                onChange={(e) =>
                  setEditingStep((s) => {
                    setValidationError(null)
                    return {
                      ...s,
                      type: e.target.value as WorkflowStep["type"],
                    }
                  })
                }
                className="w-full h-10 rounded-md border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="session">Jules Session</option>
                <option value="condition">Condition</option>
                <option value="delay">Delay</option>
                <option value="notification">Notification</option>
              </select>
            </div>

            {editingStep?.type === "session" && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Prompt Template</label>
                <Textarea
                  placeholder="Describe the task for this step..."
                  value={(editingStep?.config?.prompt as string) || ""}
                  onChange={(e) =>
                    setEditingStep((s) => ({
                      ...s,
                      config: { ...s?.config, prompt: e.target.value },
                    }))
                  }
                />
                <Input
                  placeholder="Source ID (e.g. sources/abc123)"
                  value={(editingStep?.config?.sourceId as string) || ""}
                  onChange={(e) =>
                    setEditingStep((s) => ({
                      ...s,
                      config: { ...s?.config, sourceId: e.target.value },
                    }))
                  }
                />
                <Input
                  placeholder="Starting branch (optional)"
                  value={(editingStep?.config?.branch as string) || ""}
                  onChange={(e) =>
                    setEditingStep((s) => ({
                      ...s,
                      config: { ...s?.config, branch: e.target.value },
                    }))
                  }
                />
              </div>
            )}

            {editingStep?.type === "condition" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Left Value</label>
                  <Input
                    placeholder='Use "$lastSessionState", "$lastStepType", or a literal value'
                    value={(editingStep?.config?.left as string) || ""}
                    onChange={(e) =>
                      setEditingStep((s) => ({
                        ...s,
                        config: { ...s?.config, left: e.target.value },
                      }))
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Variables: $lastSessionState, $lastSessionId, $lastStepType, $lastStepId
                  </p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Operator</label>
                  <select
                    value={(editingStep?.config?.operator as string) || "truthy"}
                    onChange={(e) =>
                      setEditingStep((s) => ({
                        ...s,
                        config: { ...s?.config, operator: e.target.value },
                      }))
                    }
                    className="w-full h-10 rounded-md border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <option value="truthy">Truthy (left value exists)</option>
                    <option value="equals">Equals</option>
                    <option value="not_equals">Not equals</option>
                    <option value="contains">Contains</option>
                    <option value="greater_than">Greater than</option>
                    <option value="less_than">Less than</option>
                  </select>
                </div>
                {(editingStep?.config?.operator as string) !== "truthy" && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Right Value</label>
                    <Input
                      placeholder="Value to compare against"
                      value={(editingStep?.config?.right as string) || ""}
                      onChange={(e) =>
                        setEditingStep((s) => ({
                          ...s,
                          config: { ...s?.config, right: e.target.value },
                        }))
                      }
                    />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">If True → Step ID</label>
                    <Input
                      placeholder="Step ID to jump to if true"
                      value={(editingStep?.conditionTrueStepId as string) || ""}
                      onChange={(e) =>
                        setEditingStep((s) => ({
                          ...s,
                          conditionTrueStepId: e.target.value || undefined,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">If False → Step ID</label>
                    <Input
                      placeholder="Step ID to jump to if false"
                      value={(editingStep?.conditionFalseStepId as string) || ""}
                      onChange={(e) =>
                        setEditingStep((s) => ({
                          ...s,
                          conditionFalseStepId: e.target.value || undefined,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {editingStep?.type === "delay" && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Delay (seconds)</label>
                <Input
                  type="number"
                  min="0"
                  value={(editingStep?.config?.delay as number) || 0}
                  onChange={(e) =>
                    setEditingStep((s) => ({
                      ...s,
                      config: { ...s?.config, delay: parseInt(e.target.value) || 0 },
                    }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Pause workflow execution for this many seconds before continuing
                </p>
              </div>
            )}

            {editingStep?.type === "notification" && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Notification Message</label>
                <Textarea
                  placeholder="What should the notification say?"
                  value={(editingStep?.config?.message as string) || ""}
                  onChange={(e) =>
                    setEditingStep((s) => ({
                      ...s,
                      config: { ...s?.config, message: e.target.value },
                    }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  This message will appear as a toast notification when the step executes
                </p>
              </div>
            )}

            {validationError && (
              <p className="text-sm text-destructive">{validationError}</p>
            )}

            <div className="flex gap-2 justify-end pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setEditingStep(null)
                  setValidationError(null)
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleSaveStep}>Save Step</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
