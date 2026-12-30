"use client"

import React, { memo } from "react"
import Link from "next/link"
import { GitBranch, Play, Plus, Settings2, Trash2, Download, Copy, ListChecks, ShieldAlert } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { type Workflow, type WorkflowStep } from "@/lib/store"
import { analyzeWorkflowRisk } from "@/modules/adversarial"

// Optimization: Shared formatters to prevent parsing locale on render
const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
})

export type WorkflowRunState = {
  status: "idle" | "running" | "success" | "error"
  lastRunAt?: string
  lastSessionId?: string
  lastNotification?: string
  error?: string
}

export type WorkflowRunStatus = {
  state: "idle" | "running" | "success" | "error"
  message?: string
}

interface WorkflowCardProps {
  workflow: Workflow
  runState?: WorkflowRunState
  runStatus?: WorkflowRunStatus
  isEditing: boolean
  onRun: (workflowId: string) => void
  onDryRun: (workflowId: string) => void
  onDelete: (workflowId: string) => void
  onExport: (workflow: Workflow) => void
  onDuplicate: (workflow: Workflow) => void
  onAddStep: (workflowId: string) => void
  onEditStep: (workflowId: string, step: WorkflowStep) => void
  onRemoveStep: (workflow: Workflow, stepId: string) => void
}

export const WorkflowCard = memo(function WorkflowCard({
  workflow,
  runState,
  runStatus,
  isEditing,
  onRun,
  onDryRun,
  onDelete,
  onExport,
  onDuplicate,
  onAddStep,
  onEditStep,
  onRemoveStep,
}: WorkflowCardProps) {
  const status = runState?.status ?? "idle"
  const statusVariant =
    status === "success"
      ? "outline"
      : status === "error"
      ? "destructive"
      : status === "running"
      ? "secondary"
      : "secondary"

  const labelForStepType = (type: unknown) =>
    typeof type === "string" && type.trim() ? type.replace(/_/g, " ") : "step"
  const stepLabelById = new Map(workflow.steps.map((step, index) => [
    step.id,
    step.name || `${index + 1}. ${labelForStepType(step.type)}`,
  ]))
  const riskFindings = React.useMemo(
    () =>
      analyzeWorkflowRisk({
        id: workflow.id,
        name: workflow.name,
        steps: workflow.steps.map((step) => ({ type: step.type, name: step.name, config: step.config })),
      }),
    [workflow.id, workflow.name, workflow.steps],
  )
  const hasHighRisk = riskFindings.some(
    (finding) => finding.severity === "critical" || finding.severity === "high",
  )

  return (
    <Card className="group overflow-hidden rounded-[1.75rem] border border-border/70 bg-card/85 shadow-token-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md">
      <CardContent className="p-0">
        {runStatus?.message && (
          <div
            className={`border-b px-5 py-3 text-sm ${
              runStatus.state === "error"
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : runStatus.state === "success"
                ? "border-primary/25 bg-primary/10 text-primary"
                : "border-border text-muted-foreground bg-muted/10"
            }`}
          >
            {runStatus.message}
          </div>
        )}
        <div className="flex flex-col gap-5 p-5 md:p-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div className="flex w-full items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-token-sm">
                <GitBranch className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="border-border/70 bg-muted/45 text-muted-foreground">
                    {workflow.steps.length} {workflow.steps.length === 1 ? "step" : "steps"}
                  </Badge>
                  <Badge variant={statusVariant} className="capitalize">
                    {status === "idle" ? "Idle" : status}
                  </Badge>
                  {hasHighRisk ? (
                    <Badge
                      variant="outline"
                      className="border-warning/40 bg-warning/10 text-warning"
                      title={`${riskFindings.length} adversarial workflow finding${riskFindings.length === 1 ? "" : "s"}`}
                    >
                      <ShieldAlert className="mr-1 h-3 w-3" aria-hidden />
                      Risk
                    </Badge>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-semibold tracking-tight text-foreground">{workflow.name}</h3>
                  {workflow.description ? (
                    <p className="max-w-3xl text-sm leading-6 text-muted-foreground md:text-base">
                      {workflow.description}
                    </p>
                  ) : (
                    <p className="text-sm leading-6 text-muted-foreground">
                      Add a description so collaborators can understand what this workflow automates before opening the editor.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground md:text-sm">
                  {runState?.lastRunAt ? (
                    <span>Last run {timeFormatter.format(Date.parse(runState.lastRunAt))}</span>
                  ) : (
                    <span>No recent run yet</span>
                  )}
                  {runState?.lastNotification && <span>Notification: {runState.lastNotification}</span>}
                  {runState?.lastSessionId && <span>Session: {runState.lastSessionId}</span>}
                  {runState?.error && <span className="text-destructive">{runState.error}</span>}
                </div>
              </div>
            </div>
            <div className="flex w-full flex-wrap gap-2 xl:w-auto xl:justify-end">
              <Button
                size="sm"
                className="h-11 rounded-xl px-4"
                onClick={() => onRun(workflow.id)}
                disabled={runStatus?.state === "running"}
              >
                {runStatus?.state === "running" ? (
                  <Spinner className="mr-2 h-4 w-4" />
                ) : (
                  <Play className="mr-2 h-4 w-4" />
                )}
                {runStatus?.state === "running" ? "Running..." : "Run workflow"}
                <span className="sr-only"> {workflow.name}</span>
              </Button>
              <Button asChild variant="outline" size="sm" className="h-11 rounded-xl px-4">
                <Link href={`/workflows/${workflow.id}`}>
                  <Settings2 className="mr-2 h-4 w-4" />
                  Visual editor
                  <span className="sr-only"> for {workflow.name}</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-11 rounded-xl px-4"
                onClick={() => onDryRun(workflow.id)}
                disabled={runStatus?.state === "running"}
              >
                <ListChecks className="mr-2 h-4 w-4" />
                Dry run
                <span className="sr-only"> {workflow.name}</span>
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
              onClick={() => onExport(workflow)}
            >
              <Download className="h-4 w-4" />
              <span className="sr-only">Export workflow {workflow.name}</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
              onClick={() => onDuplicate(workflow)}
            >
              <Copy className="h-4 w-4" />
              <span className="sr-only">Duplicate workflow {workflow.name}</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10 rounded-xl text-destructive hover:text-destructive shrink-0"
              onClick={() => onDelete(workflow.id)}
            >
              <Trash2 className="h-4 w-4" />
              <span className="sr-only">Delete workflow {workflow.name}</span>
            </Button>
          </div>
        </div>

        {isEditing && (
          <div className="animate-in slide-in-from-top-4 border-t border-border/70 bg-muted/20 px-5 pb-5 duration-200 md:px-6">
            <div className="flex items-center justify-between py-4">
              <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Steps</h4>
              <Button size="sm" variant="outline" className="rounded-xl" onClick={() => onAddStep(workflow.id)}>
                <Plus className="mr-2 h-3.5 w-3.5" />
                Add Step
                <span className="sr-only"> to {workflow.name}</span>
              </Button>
            </div>

            <div className="space-y-2">
              {workflow.steps.length > 0 ? (
                workflow.steps.map((step, idx) => (
                  <div key={step.id} className="group/step flex items-center gap-4 rounded-2xl border border-border/70 bg-card/90 p-3 shadow-token-sm">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                      {idx + 1}
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm capitalize">{labelForStepType(step.type)}</span>
                        {step.name ? (
                          <Badge variant="secondary" className="text-[10px] py-0">
                            {step.name}
                          </Badge>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-2 text-[10px] text-muted-foreground">
                        {step.nextStepId ? <span>Next: {stepLabelById.get(step.nextStepId) ?? "missing step"}</span> : null}
                        {step.conditionTrueStepId ? <span>True: {stepLabelById.get(step.conditionTrueStepId) ?? "missing step"}</span> : null}
                        {step.conditionFalseStepId ? <span>False: {stepLabelById.get(step.conditionFalseStepId) ?? "missing step"}</span> : null}
                        {step.parallelGroupId ? <span>Parallel: {step.parallelGroupId}</span> : null}
                        {step.waitForAll ? <span>waitForAll</span> : null}
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-100 sm:opacity-0 sm:group-hover/step:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-11 w-11 rounded-xl sm:h-8 sm:w-8"
                        onClick={() => onEditStep(workflow.id, step)}
                      >
                        <Settings2 className="h-5 w-5 sm:h-4 sm:w-4" />
                        <span className="sr-only">Edit step {idx + 1}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-11 w-11 rounded-xl text-destructive hover:text-destructive sm:h-8 sm:w-8"
                        onClick={() => onRemoveStep(workflow, step.id)}
                      >
                        <Trash2 className="h-5 w-5 sm:h-4 sm:w-4" />
                        <span className="sr-only">Delete step {idx + 1}</span>
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-border/80 py-8 text-center">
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
