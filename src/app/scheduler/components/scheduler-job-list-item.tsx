"use client"

import type { MouseEvent } from "react"
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit,
  History,
  Play,
  Trash2,
} from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import type { ScheduledJob } from "@/lib/store"
import { formatDateTime } from "../scheduler-format"

type SchedulerJobListItemProps = {
  job: ScheduledJob
  getWorkflowName: (id: string) => string
  runningJobId: string | null
  onExport: (job: ScheduledJob, e: MouseEvent) => void
  onRunNow: (job: ScheduledJob) => void
  onEdit: (job: ScheduledJob) => void
  onDuplicate: (job: ScheduledJob) => void
  onOpenHistory: (jobId: string) => void
  onToggleEnabled: (job: ScheduledJob) => void
  onDelete: (id: string) => void
}

export function SchedulerJobListItem({
  job,
  getWorkflowName,
  runningJobId,
  onExport,
  onRunNow,
  onEdit,
  onDuplicate,
  onOpenHistory,
  onToggleEnabled,
  onDelete,
}: SchedulerJobListItemProps) {
  return (
    <div className="group flex flex-col gap-3 md:flex-row md:items-center md:justify-between p-3 md:p-4 rounded-xl border bg-card hover:bg-accent/50 transition-all">
      <div className="flex items-center gap-3 md:gap-4">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-full ${
            job.lastRunStatus === "success"
              ? "bg-primary/10 text-primary"
              : job.lastRunStatus === "failure"
                ? "bg-destructive/10 text-destructive"
                : job.enabled
                  ? "bg-primary/10 text-primary"
                  : "bg-muted text-muted-foreground"
          }`}
          title={
            job.lastRunResult ||
            (job.lastRun ? `Last run: ${formatDateTime(job.lastRun)}` : "No runs yet")
          }
        >
          {job.lastRunStatus === "success" ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : job.lastRunStatus === "failure" ? (
            <AlertCircle className="h-5 w-5" />
          ) : (
            <Clock className="h-5 w-5" />
          )}
        </div>
        <div>
          <h3 className="font-medium">{getWorkflowName(job.workflowId)}</h3>
          <div className="flex items-center gap-2 mt-1">
            <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono text-muted-foreground">
              {job.cron}
            </code>
            <span className="text-xs text-muted-foreground">
              • Next run:{" "}
              {job.nextRun ? formatDateTime(job.nextRun) : "Calculated soon..."}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 md:gap-2 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
        <Button
          size="sm"
          variant="ghost"
          onClick={(e) => onExport(job, e)}
          className="text-muted-foreground hover:text-foreground"
          title="Export Job"
        >
          <Download className="h-4 w-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onRunNow(job)}
          disabled={runningJobId === job.id}
          className="text-primary hover:text-primary hover:bg-primary/10"
          title="Run Workflow Now"
        >
          {runningJobId === job.id ? (
            <Spinner className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onEdit(job)}
          className="text-muted-foreground hover:text-foreground"
          title="Edit Job"
        >
          <Edit className="h-4 w-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onDuplicate(job)}
          className="text-muted-foreground hover:text-foreground"
          title="Duplicate Job"
        >
          <Copy className="h-4 w-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onOpenHistory(job.id)}
          className="text-muted-foreground hover:text-foreground"
          title="View Run History"
        >
          <History className="h-4 w-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onToggleEnabled(job)}
          className={
            job.enabled
              ? "text-primary hover:text-primary"
              : "text-muted-foreground hover:text-foreground"
          }
          title={job.enabled ? "Disable Job" : "Enable Job"}
        >
          {job.enabled ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onDelete(job.id)}
          className="text-destructive hover:text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
