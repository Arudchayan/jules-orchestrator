"use client"

import { AlertCircle, CheckCircle2, Clock, Plus, Save, Trash2, Edit, Play, Copy, History, Download, Upload, Search } from "@/components/icons"
import { useState, useMemo, useRef } from "react"
import { toast } from "sonner"
import { v4 as uuidv4 } from "uuid"

import { getNextRuns } from "@/lib/scheduler"
import { describeCron } from "@/lib/cron-description"
import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ScheduledJob, useAppStore } from "@/lib/store"
import { Spinner } from "@/components/ui/spinner"
import { duplicateScheduledJob, exportScheduledJob, importScheduledJob } from "@/lib/data-management"

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: "short",
  timeStyle: "short",
})

function formatDateTime(date: string | number | Date) {
  return DATE_TIME_FORMATTER.format(
    typeof date === "number" ? date : typeof date === "string" ? Date.parse(date) : date.getTime()
  )
}

const CRON_PRESETS = [
  { label: "Every minute", value: "* * * * *" },
  { label: "Every hour", value: "0 * * * *" },
  { label: "Every day at midnight", value: "0 0 * * *" },
  { label: "Every day at 8 AM", value: "0 8 * * *" },
  { label: "Every Monday at 9 AM", value: "0 9 * * 1" },
  { label: "First of the month", value: "0 0 1 * *" },
]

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
  const [cron, setCron] = useState("0 0 * * *")
  const [enabled, setEnabled] = useState(true)
  const [runningJobId, setRunningJobId] = useState<string | null>(null)
  const [historyJobId, setHistoryJobId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const selectedHistoryJob = useMemo(() => {
    if (!historyJobId) return null
    return scheduledJobs.find((j) => j.id === historyJobId) || null
  }, [scheduledJobs, historyJobId])

  const selectedJobHistory = useMemo(() => {
    return selectedHistoryJob?.runHistory || []
  }, [selectedHistoryJob])

  const nextRuns = useMemo(() => {
    if (!cron) return []
    try {
      return getNextRuns(cron, 5)
    } catch {
      return []
    }
  }, [cron])

  const cronDescription = useMemo(() => {
    return describeCron(cron)
  }, [cron])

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
    setCron("0 0 * * *")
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
          loading: 'Starting workflow...',
          success: 'Workflow execution started',
          error: (err) => `Failed to run workflow: ${err.message}`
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

  const handleExport = (job: ScheduledJob, e: React.MouseEvent) => {
    e.stopPropagation()
    exportScheduledJob(job)
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const workflowNameMap = useMemo(() => {
    return new Map(workflows.map(w => [w.id, w.name]))
  }, [workflows])

  const getWorkflowName = useMemo(() => {
    return (id: string) => workflowNameMap.get(id) || "Unknown Workflow"
  }, [workflowNameMap])

  type SearchableJob = typeof scheduledJobs[0] & { _searchIndex: string }
  const searchableJobs: SearchableJob[] = useMemo(() => {
    return scheduledJobs.map((job) => ({
      ...job,
      _searchIndex: (getWorkflowName(job.workflowId) + " " + job.cron).toLowerCase()
    }))
  }, [scheduledJobs, getWorkflowName])

  const filteredJobs = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableJobs.filter((job) => job._searchIndex.includes(query))
  }, [searchableJobs, searchQuery])

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Autonomous Scheduler"
        description='Configure "Nightly" agents to run checks while you sleep.'
      >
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
            <Button onClick={() => {
                if (isCreating) {
                    setIsCreating(false)
                    resetForm()
                } else {
                    setIsCreating(true)
                }
            }} variant={isCreating ? "outline" : "default"}>
              {isCreating ? "Cancel" : (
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

      {isCreating && (
        <div className="p-6 rounded-xl border bg-card text-card-foreground shadow-sm space-y-4 animate-in fade-in slide-in-from-top-4">
          <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium">{editingJobId ? "Edit Scheduled Job" : "Schedule New Job"}</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block">Target Workflow</label>
              <select
                value={workflowId}
                onChange={(e) => setWorkflowId(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="">Select a workflow...</option>
                {workflows.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block">Cron Schedule</label>
              <div className="flex gap-2">
                <div className="flex-1">
                  <Input
                    value={cron}
                    onChange={(e) => setCron(e.target.value)}
                    placeholder="e.g. 0 0 * * *"
                  />
                </div>
                <Select
                  value={
                    CRON_PRESETS.find((p) => p.value === cron)?.value || "custom"
                  }
                  onValueChange={(val) => {
                    if (val !== "custom") setCron(val)
                  }}
                >
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Preset" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="custom">Custom</SelectItem>
                    {CRON_PRESETS.map((preset) => (
                      <SelectItem key={preset.value} value={preset.value}>
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="mt-1">
                {cronDescription && (
                    <p className="text-xs font-medium text-primary mb-0.5">
                        {cronDescription}
                    </p>
                )}
                <p className="text-[10px] text-muted-foreground/70">
                    Format: Minute Hour Day Month Weekday
                </p>
              </div>
            </div>
          </div>

          <div className="border-t pt-4">
            <label className="text-xs text-muted-foreground mb-2 block font-medium">Schedule Preview</label>
            <div className="bg-muted/30 rounded-lg p-3">
              {nextRuns.length > 0 ? (
                <ul className="space-y-1.5">
                  {nextRuns.map((run, i) => (
                    <li key={i} className="text-xs text-muted-foreground flex justify-between items-center">
                      <span className="opacity-70">Run #{i + 1}</span>
                      <span className="font-mono text-foreground">{formatDateTime(run)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex items-center gap-2 text-xs text-muted-foreground/70 italic">
                  <AlertCircle className="h-3 w-3" />
                  {cron ? "Invalid cron expression or no upcoming runs found." : "Enter a cron expression to see preview."}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setIsCreating(false)
                resetForm()
              }}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave}>
              <Save className="mr-2 h-4 w-4" />
              {editingJobId ? "Update Job" : "Schedule Job"}
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {filteredJobs.length === 0 && !isCreating ? (
          searchQuery ? (
             <div className="flex flex-col items-center justify-center p-8 text-center border rounded-xl border-dashed">
                <Search className="h-8 w-8 text-muted-foreground mb-4 opacity-20" />
                <p className="text-sm font-medium">No jobs found matching your search.</p>
                <Button variant="link" onClick={() => setSearchQuery("")} className="mt-2 text-muted-foreground">Clear search</Button>
             </div>
          ) : (
             <EmptyState
               icon={Clock}
               title="No scheduled jobs"
               description="Add a job to run a workflow automatically on a schedule."
               className="border-dashed"
             />
          )
        ) : (
        filteredJobs.map((job) => (
          <div
            key={job.id}
            className="group flex flex-col gap-3 md:flex-row md:items-center md:justify-between p-3 md:p-4 rounded-xl border bg-card hover:bg-accent/50 transition-all"
          >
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
                title={job.lastRunResult || (job.lastRun ? `Last run: ${formatDateTime(job.lastRun)}` : "No runs yet")}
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
                  onClick={(e) => handleExport(job, e)}
                  className="text-muted-foreground hover:text-foreground"
                  title="Export Job"
              >
                  <Download className="h-4 w-4" />
              </Button>
              <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleRunNow(job)}
                  disabled={runningJobId === job.id}
                  className="text-primary hover:text-primary hover:bg-primary/10"
                  title="Run Workflow Now"
              >
                  {runningJobId === job.id ? <Spinner className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </Button>
              <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleEdit(job)}
                  className="text-muted-foreground hover:text-foreground"
                  title="Edit Job"
              >
                  <Edit className="h-4 w-4" />
              </Button>
              <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDuplicate(job)}
                  className="text-muted-foreground hover:text-foreground"
                  title="Duplicate Job"
              >
                  <Copy className="h-4 w-4" />
              </Button>
              <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setHistoryJobId(job.id)}
                  className="text-muted-foreground hover:text-foreground"
                  title="View Run History"
              >
                  <History className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => updateScheduledJob(job.id, { enabled: !job.enabled })}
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
                onClick={() => handleDelete(job.id)}
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )))}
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
              Recent runs for {historyJobId ? getWorkflowName(selectedHistoryJob?.workflowId || "") : "this job"}.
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
                        <div className={`mt-0.5 ${run.status === 'success' ? 'text-primary' : 'text-destructive'}`}>
                            {run.status === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                        </div>
                        <div className="flex-1 space-y-1">
                            <div className="flex justify-between items-center">
                                <span className={`text-xs font-medium uppercase ${run.status === 'success' ? 'text-primary' : 'text-destructive'}`}>
                                    {run.status}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                    {formatDateTime(run.timestamp)}
                                </span>
                            </div>
                            <p className="text-xs text-foreground/90 leading-relaxed">
                                {run.message}
                            </p>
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
