"use client"

import { AlertCircle, CheckCircle2, Clock, Plus, Save, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { v4 as uuidv4 } from "uuid"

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
import { ScheduledJob, useAppStore } from "@/lib/store"

export default function SchedulerPage() {
  const {
    scheduledJobs,
    addScheduledJob,
    updateScheduledJob,
    removeScheduledJob,
    workflows,
  } = useAppStore()

  const [isCreating, setIsCreating] = useState(false)
  const [jobToDelete, setJobToDelete] = useState<string | null>(null)
  const [workflowId, setWorkflowId] = useState("")
  const [cron, setCron] = useState("0 0 * * *")
  const [enabled, setEnabled] = useState(true)

  const handleSave = () => {
    if (!workflowId) return toast.error("Please select a workflow")
    if (!cron) return toast.error("Cron expression is required")

    const newJob: ScheduledJob = {
      id: uuidv4(),
      workflowId,
      cron,
      enabled,
    }

    addScheduledJob(newJob)
    setIsCreating(false)
    resetForm()
    toast.success("Job scheduled")
  }

  const resetForm = () => {
    setWorkflowId("")
    setCron("0 0 * * *")
    setEnabled(true)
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

  const getWorkflowName = (id: string) => {
    return workflows.find((w) => w.id === id)?.name || "Unknown Workflow"
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Autonomous Scheduler"
        description='Configure "Nightly" agents to run checks while you sleep.'
      >
        <Button onClick={() => setIsCreating(true)} disabled={isCreating}>
          <Plus className="mr-2 h-4 w-4" />
          New Job
        </Button>
      </PageHeader>

      {isCreating && (
        <div className="p-6 rounded-xl border bg-card text-card-foreground shadow-sm space-y-4 animate-in fade-in slide-in-from-top-4">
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
              <Input
                value={cron}
                onChange={(e) => setCron(e.target.value)}
                placeholder="e.g. 0 0 * * *"
              />
              <p className="text-[10px] text-muted-foreground/70 mt-1">
                Format: Minute Hour Day Month Weekday
              </p>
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
              Schedule Job
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {scheduledJobs.length === 0 && !isCreating && (
          <EmptyState
            icon={Clock}
            title="No scheduled jobs"
            description="Add a job to run a workflow automatically on a schedule."
            className="border-dashed"
          />
        )}

        {scheduledJobs.map((job) => (
          <div
            key={job.id}
            className="group flex items-center justify-between p-4 rounded-xl border bg-card hover:bg-accent/50 transition-all"
          >
            <div className="flex items-center gap-4">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full ${
                  job.enabled
                    ? "bg-emerald-500/10 text-emerald-500"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-medium">{getWorkflowName(job.workflowId)}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono text-muted-foreground">
                    {job.cron}
                  </code>
                  <span className="text-xs text-muted-foreground">
                    • Next run:{" "}
                    {job.nextRun ? new Date(job.nextRun).toLocaleString() : "Calculated soon..."}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => updateScheduledJob(job.id, { enabled: !job.enabled })}
                className={
                  job.enabled
                    ? "text-emerald-500 hover:text-emerald-600"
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
        ))}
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
    </div>
  )
}
