"use client"

import { AlertCircle, CheckCircle2, Clock, Plus, Upload, Search } from "@/components/icons"
import { useState, useMemo, useRef, type ChangeEvent, type MouseEvent } from "react"
import { toast } from "sonner"
import { v4 as uuidv4 } from "uuid"

import { getNextRuns } from "@/lib/scheduler"
import { describeCron } from "@/lib/cron-description"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScheduledJob, useAppStore } from "@/lib/store"
import { duplicateScheduledJob, exportScheduledJob, importScheduledJob } from "@/lib/data-management"
import { SchedulerEmptyState } from "./components/scheduler-empty-state"
import { SchedulerJobForm } from "./components/scheduler-job-form"
import { SchedulerJobListItem } from "./components/scheduler-job-list-item"
import { DEFAULT_CRON } from "./scheduler-constants"
import { formatDateTime } from "./scheduler-format"
import type { SearchableJob } from "./scheduler-types"

export default function SchedulerPage() {
  const {
    scheduledJobs,
    addScheduledJob,
    updateScheduledJob,
    removeScheduledJob,
    workflows,
    runWorkflow,
  } = useAppStore()

  const [isCreating, setIsCreating] = useState(false)
  const [editingJobId, setEditingJobId] = useState<string | null>(null)
  const [jobToDelete, setJobToDelete] = useState<string | null>(null)
  const [workflowId, setWorkflowId] = useState("")
  const [cron, setCron] = useState(DEFAULT_CRON)
  const [enabled, setEnabled] = useState(true)
  const [runningJobId, setRunningJobId] = useState<string | null>(null)
  const [historyJobId, setHistoryJobId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const selectedJob = useMemo(() => {
    if (!historyJobId) return null
    return scheduledJobs.find((j) => j.id === historyJobId) || null
  }, [scheduledJobs, historyJobId])

  const selectedJobHistory = selectedJob?.runHistory || []

  const nextRuns = useMemo(() => {
    if (!cron) return []
    try {
      return getNextRuns(cron, 5)
    } catch {
      return []
    }
  }, [cron])

  const cronDescription = useMemo(() => describeCron(cron), [cron])

  const handleSave = () => {
    if (!workflowId) return toast.error("Please select a workflow")
    if (!cron) return toast.error("Cron expression is required")

    if (editingJobId) {
      updateScheduledJob(editingJobId, {
        workflowId,
        cron,
        enabled,
      })
      toast.success("Job updated")
    } else {
      const newJob: ScheduledJob = {
        id: uuidv4(),
        workflowId,
        cron,
        enabled,
      }
      addScheduledJob(newJob)
      toast.success("Job scheduled")
    }

    setIsCreating(false)
    resetForm()
  }

  const resetForm = () => {
    setWorkflowId("")
    setCron(DEFAULT_CRON)
    setEnabled(true)
    setEditingJobId(null)
  }

  const handleEdit = (job: ScheduledJob) => {
    setWorkflowId(job.workflowId)
    setCron(job.cron)
    setEnabled(job.enabled)
    setEditingJobId(job.id)
    setIsCreating(true)
  }

  const handleDuplicate = (job: ScheduledJob) => {
    const result = duplicateScheduledJob(job)
    if (result.success) {
      toast.success(result.message)
    } else {
      toast.error(result.message)
    }
  }

  const handleRunNow = async (job: ScheduledJob) => {
    setRunningJobId(job.id)
    const promise = runWorkflow(job.workflowId)

    toast.promise(promise, {
      loading: "Starting workflow...",
      success: "Workflow execution started",
      error: (err) => `Failed to run workflow: ${err.message}`,
    })

    try {
      const result = await promise
      const typedResult = result as { sessionIds?: string[] } | null
      const sessionCount = typedResult?.sessionIds?.length ?? 0
      const resultSummary = `Manual Run: ${sessionCount} session(s) created`

      const updatedHistory = [
        {
          timestamp: new Date().toISOString(),
          status: "success" as const,
          message: resultSummary,
        },
        ...(job.runHistory || []),
      ].slice(0, 10)

      updateScheduledJob(job.id, {
        lastRun: new Date().toISOString(),
        lastRunStatus: "success",
        lastRunResult: resultSummary,
        runHistory: updatedHistory,
      })
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error))

      const updatedHistory = [
        {
          timestamp: new Date().toISOString(),
          status: "failure" as const,
          message: err.message,
        },
        ...(job.runHistory || []),
      ].slice(0, 10)

      updateScheduledJob(job.id, {
        lastRun: new Date().toISOString(),
        lastRunStatus: "failure",
        lastRunResult: err.message,
        runHistory: updatedHistory,
      })
    } finally {
      setRunningJobId(null)
    }
  }

  const handleDelete = (id: string) => {
    setJobToDelete(id)
  }

  const confirmDelete = () => {
    if (jobToDelete) {
      removeScheduledJob(jobToDelete)
      toast.success("Job deleted")
      setJobToDelete(null)
    }
  }

  const handleExport = (job: ScheduledJob, e: MouseEvent) => {
    e.stopPropagation()
    exportScheduledJob(job)
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const result = importScheduledJob(text)

      if (result.success) {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      console.error(error)
      toast.error("Failed to read scheduled job file")
    } finally {
      if (e.target) e.target.value = ""
    }
  }

  const getWorkflowName = useMemo(() => {
    return (id: string) => workflows.find((w) => w.id === id)?.name || "Unknown Workflow"
  }, [workflows])

  const searchableJobs: SearchableJob[] = useMemo(() => {
    return scheduledJobs.map((job) => ({
      ...job,
      _searchIndex: (getWorkflowName(job.workflowId) + " " + job.cron).toLowerCase(),
    }))
  }, [scheduledJobs, getWorkflowName])

  const filteredJobs = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableJobs.filter((job) => job._searchIndex.includes(query))
  }, [searchableJobs, searchQuery])

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader title="Scheduler" description="Cron-triggered workflow runs.">
        <div className="flex items-center gap-2">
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
          <Button
            onClick={() => {
              if (isCreating) {
                setIsCreating(false)
                resetForm()
              } else {
                setIsCreating(true)
              }
            }}
            variant={isCreating ? "outline" : "default"}
          >
            {isCreating ? (
              "Cancel"
            ) : (
              <>
                <Plus className="mr-2 h-4 w-4" />
                New Job
              </>
            )}
          </Button>
        </div>
      </PageHeader>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search scheduled jobs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 w-full md:w-[300px]"
          />
        </div>
      </div>

      {isCreating ? (
        <SchedulerJobForm
          editingJobId={editingJobId}
          workflows={workflows}
          workflowId={workflowId}
          onWorkflowIdChange={setWorkflowId}
          cron={cron}
          onCronChange={setCron}
          cronDescription={cronDescription}
          nextRuns={nextRuns}
          onCancel={() => {
            setIsCreating(false)
            resetForm()
          }}
          onSave={handleSave}
        />
      ) : null}

      <div className="space-y-3">
        {filteredJobs.length === 0 && !isCreating ? (
          <SchedulerEmptyState
            searchQuery={searchQuery}
            onClearSearch={() => setSearchQuery("")}
          />
        ) : (
          filteredJobs.map((job) => (
            <SchedulerJobListItem
              key={job.id}
              job={job}
              getWorkflowName={getWorkflowName}
              runningJobId={runningJobId}
              onExport={handleExport}
              onRunNow={handleRunNow}
              onEdit={handleEdit}
              onDuplicate={handleDuplicate}
              onOpenHistory={setHistoryJobId}
              onToggleEnabled={(j) =>
                updateScheduledJob(j.id, { enabled: !j.enabled })
              }
              onDelete={handleDelete}
            />
          ))
        )}
      </div>
      <Dialog open={!!jobToDelete} onOpenChange={(open) => !open && setJobToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Scheduled Job</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this scheduled job? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setJobToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!historyJobId} onOpenChange={(open) => !open && setHistoryJobId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Execution History</DialogTitle>
            <DialogDescription>
              Recent runs for{" "}
              {historyJobId ? getWorkflowName(selectedJob?.workflowId || "") : "this job"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
            {selectedJobHistory.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No history recorded yet.
              </div>
            ) : (
              selectedJobHistory.map((run, i) => (
                <div key={i} className="flex gap-3 items-start p-3 rounded-lg border bg-muted/20">
                  <div
                    className={`mt-0.5 ${run.status === "success" ? "text-primary" : "text-destructive"}`}
                  >
                    {run.status === "success" ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <AlertCircle className="h-4 w-4" />
                    )}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex justify-between items-center">
                      <span
                        className={`text-xs font-medium uppercase ${run.status === "success" ? "text-primary" : "text-destructive"}`}
                      >
                        {run.status}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {formatDateTime(run.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs text-foreground/90 leading-relaxed">{run.message}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
