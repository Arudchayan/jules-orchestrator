"use client"

import { useState, useMemo, useRef, useEffect } from "react"
import { useAppStore } from "@/lib/store"
import { 
  Plus, 
  Trash2, 
  Calendar, 
  Play, 
  History, 
  Settings, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  MoreVertical,
  Search,
  Upload,
  Download,
  CopyPlus
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { format } from "date-fns"
import { ScrollArea } from "@/components/ui/scroll-area"
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu"
import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"

export default function SchedulerPage() {
  const { scheduledJobs, workflows, addScheduledJob, removeScheduledJob, updateScheduledJob, runWorkflow } = useAppStore()
  const [isAdding, setIsCreating] = useState(false)
  const [workflowId, setWorkflowId] = useState("")
  const [cron, setCron] = useState("")
  const [historyJobId, setHistoryJobId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ⚡ PERFORMANCE OPTIMIZATION: Extract inline find operations out of render cycle
  // Re-evaluating selectedJob on every re-render (e.g. while typing in search)
  // is O(N) and expensive.
  const selectedJob = useMemo(() => {
    if (!historyJobId) return null
    return scheduledJobs.find((j) => j.id === historyJobId) || null
  }, [scheduledJobs, historyJobId])

  const selectedJobHistory = selectedJob?.runHistory || []

  const nextRuns = useMemo(() => {
    if (!cron) return []
    // This would normally use a library like cron-parser
    return ["2024-04-10 09:00:00", "2024-04-11 09:00:00", "2024-04-12 09:00:00"]
  }, [cron])

  const handleAdd = () => {
    if (!workflowId || !cron) return

    addScheduledJob({
      id: crypto.randomUUID(),
      workflowId,
      cron,
      enabled: true,
      runHistory: []
    })

    setWorkflowId("")
    setCron("")
    setIsCreating(false)
    toast.success("Job scheduled successfully")
  }

  const toggleJob = (id: string, enabled: boolean) => {
    updateScheduledJob(id, { enabled })
    toast.success(enabled ? "Job enabled" : "Job disabled")
  }

  // ⚡ PERFORMANCE OPTIMIZATION: pre-compute workflow name map
  const workflowNameMap = useMemo(() => {
    return new Map(workflows.map(w => [w.id, w.name]))
  }, [workflows])

  const getWorkflowName = (id: string) => workflowNameMap.get(id) || "Unknown Workflow"

  type SearchableJob = typeof scheduledJobs[0] & { _searchIndex: string }

  const searchableJobs: SearchableJob[] = useMemo(() => {
    return scheduledJobs.map((job) => ({
      ...job,
      _searchIndex: (getWorkflowName(job.workflowId) + " " + job.cron).toLowerCase(),
    }))
  }, [scheduledJobs, workflowNameMap])

  const filteredJobs = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableJobs.filter((job) => job._searchIndex.includes(query))
  }, [searchableJobs, searchQuery])

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Scheduler"
        description="Automate your workflows with cron-based scheduling."
      >
        <Button onClick={() => setIsCreating(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Schedule Workflow
        </Button>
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

      {scheduledJobs.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No scheduled jobs"
          description="Keep your project running smoothly by scheduling recurring maintenance or analysis tasks."
          action={
            <Button onClick={() => setIsCreating(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Schedule your first workflow
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {filteredJobs.map((job) => (
            <Card key={job.id} className={job.enabled ? "" : "opacity-60"}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="space-y-1">
                  <CardTitle className="text-base font-semibold">
                    {getWorkflowName(job.workflowId)}
                  </CardTitle>
                  <CardDescription className="flex items-center gap-2">
                    <Clock className="h-3 w-3" />
                    {job.cron}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={job.enabled ? "default" : "secondary"}>
                    {job.enabled ? "Active" : "Paused"}
                  </Badge>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon" variant="ghost">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => runWorkflow(job.workflowId)}>
                        <Play className="mr-2 h-4 w-4" />
                        Run Now
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setHistoryJobId(job.id)}>
                        <History className="mr-2 h-4 w-4" />
                        View History
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => toggleJob(job.id, !job.enabled)}>
                        {job.enabled ? "Pause Job" : "Enable Job"}
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        className="text-destructive" 
                        onClick={() => removeScheduledJob(job.id)}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-xs text-muted-foreground">
                  Last run: {job.runHistory.length > 0 
                    ? format(new Date(job.runHistory[0].timestamp), "PPP p")
                    : "Never"}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add Job Dialog */}
      <Dialog open={isAdding} onOpenChange={setIsCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule Workflow</DialogTitle>
            <DialogDescription>
              Create a new recurring schedule for an existing workflow.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="workflow">Workflow</Label>
              <Select value={workflowId} onValueChange={setWorkflowId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select workflow" />
                </SelectTrigger>
                <SelectContent>
                  {workflows.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cron">Cron Expression</Label>
              <div className="flex gap-2">
                <Input
                  id="cron"
                  placeholder="0 9 * * *"
                  value={cron}
                  onChange={(e) => setCron(e.target.value)}
                />
                <Button variant="outline" size="icon" onClick={() => setCron("0 9 * * *")}>
                  <Clock className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground">
                Format: minute hour day month weekday
              </p>
            </div>
            
            {cron && (
              <div className="rounded-md bg-muted p-3">
                <h4 className="mb-2 text-xs font-semibold">Next expected runs:</h4>
                <ul className="space-y-1">
                  {nextRuns.map((run, i) => (
                    <li key={i} className="text-[10px] text-muted-foreground">
                      {run}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsCreating(false)}>
              Cancel
            </Button>
            <Button onClick={handleAdd} disabled={!workflowId || !cron}>
              Schedule Job
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History Dialog */}
      <Dialog open={!!historyJobId} onOpenChange={(open) => !open && setHistoryJobId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Execution History</DialogTitle>
            <DialogDescription>
              Recent runs for{" "}
              {historyJobId ? getWorkflowName(selectedJob?.workflowId || "") : "this job"}.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[400px]">
            {selectedJobHistory.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No execution history yet.
              </div>
            ) : (
              <div className="space-y-4 pr-4">
                {selectedJobHistory.map((run, i) => (
                  <div key={i} className="flex items-start gap-4 rounded-lg border p-3">
                    {run.success ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 text-primary" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-5 w-5 text-destructive" />
                    )}
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">
                          {run.success ? "Success" : "Failed"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(run.timestamp), "PPP p")}
                        </span>
                      </div>
                      {!run.success && (
                        <p className="text-xs text-destructive">{run.error}</p>
                      )}
                      {run.result && (
                        <pre className="mt-2 rounded bg-muted p-2 text-[10px]">
                          {JSON.stringify(run.result, null, 2)}
                        </pre>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  )
}
