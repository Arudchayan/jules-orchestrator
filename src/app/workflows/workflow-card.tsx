"use client"

import React, { memo } from "react"
import Link from "next/link"
import { GitBranch, Play, Plus, Settings2, Trash2, Download, Copy, Sparkles } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { PresenceAvatars } from "@/components/presence-avatars"
import { type Workflow, type WorkflowStep } from "@/lib/store"

// Optimization: Shared formatters to prevent parsing locale on render
const timeFormatter = new Intl.DateTimeFormat(undefined, {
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

type WorkflowCardStatus = {
  state: "idle" | "running" | "success" | "error"
  message?: string
}

type WorkflowCardSimulatedOutput = {
  lines: string[]
  finishedAt: string
}

interface WorkflowCardProps {
  workflow: Workflow
  runState?: WorkflowRunState
  runStatus?: WorkflowCardStatus
  simulatedOutput?: WorkflowCardSimulatedOutput
  isEditing: boolean
  onRun: (workflowId: string) => void
  onSimulate: (workflow: Workflow) => void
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
  simulatedOutput,
  isEditing,
  onRun,
  onSimulate,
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

  return (
    <Card className="group hover:border-primary/50 transition-all overflow-hidden">
      <CardContent className="p-0">
        {runStatus?.message && (
          <div
            className={`px-5 py-3 text-sm border-b ${
              runStatus.state === "error"
                ? "border-destructive/30 text-destructive bg-destructive/10"
                : runStatus.state === "success"
                ? "border-emerald-500/30 text-emerald-500 bg-emerald-500/10"
                : "border-border text-muted-foreground bg-muted/5"
            }`}
          >
            {runStatus.message}
          </div>
        )}
        <div className="p-5 flex flex-col sm:flex-row items-start justify-between gap-4">
          <div className="flex items-center gap-3 w-full">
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
                  ? ` · Last run ${timeFormatter.format(new Date(runState.lastRunAt))}`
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
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 sm:h-9 sm:w-9 text-muted-foreground hover:text-foreground shrink-0"
              aria-label="Export workflow"
              onClick={() => onExport(workflow)}
            >
              <Download className="h-5 w-5 sm:h-4 sm:w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 sm:h-9 sm:w-9 text-muted-foreground hover:text-foreground shrink-0"
              aria-label="Duplicate workflow"
              onClick={() => onDuplicate(workflow)}
            >
              <Copy className="h-5 w-5 sm:h-4 sm:w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 sm:h-9 sm:w-9 text-destructive hover:text-destructive shrink-0"
              aria-label="Delete workflow"
              onClick={() => onDelete(workflow.id)}
            >
              <Trash2 className="h-5 w-5 sm:h-4 sm:w-4" />
            </Button>
            <Button asChild variant="outline" size="sm" className="h-11 sm:h-9 flex-1 sm:flex-none" aria-label="Open visual editor">
              <Link href={`/workflows/${workflow.id}`}>
                <Settings2 className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                Visual Editor
              </Link>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-11 sm:h-9 flex-1 sm:flex-none"
              aria-label="Simulate workflow"
              onClick={() => onSimulate(workflow)}
            >
              <Sparkles className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
              Simulate
            </Button>
            <Button
              size="sm"
              className="h-11 sm:h-9 flex-1 sm:flex-none"
              aria-label="Run workflow"
              onClick={() => onRun(workflow.id)}
              disabled={runStatus?.state === "running"}
            >
              {runStatus?.state === "running" ? (
                <Spinner className="mr-2 h-4 w-4" />
              ) : (
                <Play className="mr-2 h-4 w-4" />
              )}
              {runStatus?.state === "running" ? "Running..." : "Run"}
            </Button>
          </div>
        </div>

        {simulatedOutput?.lines && (
          <div className="px-5 pb-5 border-t bg-muted/10">
            <div className="flex items-center justify-between py-4">
              <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Simulated Output
              </h4>
              <span className="text-xs text-muted-foreground">
                {timeFormatter.format(new Date(simulatedOutput.finishedAt))}
              </span>
            </div>
            <div className="rounded-lg border bg-background/80 p-3 text-xs font-mono text-muted-foreground whitespace-pre-wrap">
              {simulatedOutput.lines.join("\n")}
            </div>
          </div>
        )}

        {isEditing && (
          <div className="px-5 pb-5 border-t bg-muted/20 animate-in slide-in-from-top-4 duration-200">
            <div className="flex items-center justify-between py-4">
              <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Steps</h4>
              <Button size="sm" variant="outline" onClick={() => onAddStep(workflow.id)}>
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
                    <div className="flex gap-1 opacity-100 sm:opacity-0 sm:group-hover/step:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-11 w-11 sm:h-7 sm:w-7"
                        aria-label="Edit step"
                        onClick={() => onEditStep(workflow.id, step)}
                      >
                        <Settings2 className="h-5 w-5 sm:h-3.5 sm:w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-11 w-11 sm:h-7 sm:w-7 text-destructive hover:text-destructive"
                        aria-label="Delete step"
                        onClick={() => onRemoveStep(workflow, step.id)}
                      >
                        <Trash2 className="h-5 w-5 sm:h-3.5 sm:w-3.5" />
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
