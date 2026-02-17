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

export type WorkflowRunState = {
  status: "idle" | "running" | "success" | "error"
  lastRunAt?: string
  lastSessionId?: string
  lastNotification?: string
  error?: string
}

export type WorkflowCardStatus = {
  state: "idle" | "running" | "success" | "error"
  message?: string
}

export type WorkflowCardSimulatedOutput = {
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
              onClick={() => onExport(workflow)}
            >
              <Download className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground"
              aria-label="Duplicate workflow"
              onClick={() => onDuplicate(workflow)}
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive hover:text-destructive"
              aria-label="Delete workflow"
              onClick={() => onDelete(workflow.id)}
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
              onClick={() => onSimulate(workflow)}
            >
              <Sparkles className="mr-2 h-4 w-4" />
              Simulate
            </Button>
            <Button
              size="sm"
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
                {new Date(simulatedOutput.finishedAt).toLocaleTimeString()}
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
                    <div className="flex gap-1 opacity-0 group-hover/step:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        aria-label="Edit step"
                        onClick={() => onEditStep(workflow.id, step)}
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        aria-label="Delete step"
                        onClick={() => onRemoveStep(workflow, step.id)}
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
