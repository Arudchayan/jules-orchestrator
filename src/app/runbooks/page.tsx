"use client"

import {
  AlertTriangle,
  CalendarClock,
  ClipboardList,
  CopyPlus,
  Plus,
  Search,
  Trash2,
  Download,
  Upload,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"

import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Runbook, RunbookStep, useAppStore } from "@/lib/store"
import { duplicateRunbook, exportRunbook, importRunbook } from "@/lib/data-management"
import { toast } from "sonner"

type AlertOption = {
  id: string
  name: string
  description: string
  severity: "critical" | "high" | "medium" | "low"
}

const ALERT_OPTIONS: AlertOption[] = [
  {
    id: "dependabot-critical",
    name: "Critical dependency vulnerability",
    description: "Triggered when Dependabot flags a critical security advisory.",
    severity: "critical",
  },
  {
    id: "service-degradation",
    name: "Service degradation warning",
    description: "Fires when latency or error rate thresholds are exceeded.",
    severity: "high",
  },
  {
    id: "oncall-handoff",
    name: "On-call handoff",
    description: "Alerts when primary coverage changes or escalations occur.",
    severity: "medium",
  },
]

const SEVERITY_STYLES: Record<AlertOption["severity"], string> = {
  critical: "border-destructive/30 bg-destructive/10 text-destructive",
  high: "border-accent/30 bg-accent/10 text-accent",
  medium: "border-primary/30 bg-primary/10 text-primary",
  low: "border-primary/30 bg-primary/10 text-primary",
}

const createEmptyStep = (): RunbookStep => ({
  id: crypto.randomUUID(),
  title: "",
  detail: "",
})

type SearchableRunbook = Runbook & { _searchIndex: string }

export default function RunbooksPage() {
  const { runbooks, addRunbook, removeRunbook, scheduledJobs, workflows } = useAppStore()
  const searchParams = useSearchParams()
  const initialQuery = searchParams.get("q") ?? ""

  const [isCreating, setIsCreating] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [steps, setSteps] = useState<RunbookStep[]>([createEmptyStep()])
  const [alertIds, setAlertIds] = useState<string[]>([])
  const [scheduleIds, setScheduleIds] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState(initialQuery)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const searchableRunbooks: SearchableRunbook[] = useMemo(() => {
    return runbooks.map((runbook) => ({
      ...runbook,
      _searchIndex: (runbook.name + " " + (runbook.description || "")).toLowerCase(),
    }))
  }, [runbooks])

  const filteredRunbooks = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableRunbooks.filter((runbook) => {
      return runbook._searchIndex.includes(query)
    })
  }, [searchableRunbooks, searchQuery])

  useEffect(() => {
    const query = searchParams.get("q") ?? ""
    setSearchQuery(query)
  }, [searchParams])

  const scheduleOptions = useMemo(() => {
    const workflowsMap = new Map(workflows.map((workflow) => [workflow.id, workflow.name]))
    return scheduledJobs.map((job) => {
      const workflowName = workflowsMap.get(job.workflowId)
      return {
        id: job.id,
        label: `${workflowName ?? "Unknown Workflow"} • ${job.cron}`,
      }
    })
  }, [scheduledJobs, workflows])

  const alertMap = useMemo(
    () => new Map(ALERT_OPTIONS.map((option) => [option.id, option])),
    []
  )

  const scheduleMap = useMemo(
    () => new Map(scheduleOptions.map((option) => [option.id, option.label])),
    [scheduleOptions]
  )

  const resetForm = () => {
    setName("")
    setDescription("")
    setSteps([createEmptyStep()])
    setAlertIds([])
    setScheduleIds([])
    setIsCreating(false)
  }

  const handleDuplicate = (runbook: Runbook, e: React.MouseEvent) => {
    e.stopPropagation()
    const result = duplicateRunbook(runbook)
    if (result.success) {
      toast.success(result.message)
    } else {
      toast.error(result.message)
    }
  }

  const handleCreate = () => {
    const trimmedSteps = steps
      .map((step) => ({
        ...step,
        title: step.title.trim(),
        detail: step.detail?.trim(),
      }))
      .filter((step) => step.title.length > 0)

    if (!name.trim() || trimmedSteps.length === 0) return

    const now = new Date().toISOString()
    const newRunbook: Runbook = {
      id: crypto.randomUUID(),
      name: name.trim(),
      description: description.trim(),
      steps: trimmedSteps,
      alertIds,
      scheduleIds,
      createdAt: now,
      updatedAt: now,
    }

    addRunbook(newRunbook)
    resetForm()
  }

  const updateStep = (index: number, updates: Partial<RunbookStep>) => {
    setSteps((prev) =>
      prev.map((step, stepIndex) => (stepIndex === index ? { ...step, ...updates } : step))
    )
  }

  const addStep = () => {
    setSteps((prev) => [...prev, createEmptyStep()])
  }

  const removeStep = (index: number) => {
    setSteps((prev) => prev.filter((_, stepIndex) => stepIndex !== index))
  }

  const toggleAlert = (id: string) => {
    setAlertIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  const toggleSchedule = (id: string) => {
    setScheduleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const result = importRunbook(text)

      if (result.success) {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      console.error(error)
      toast.error("Failed to read runbook file")
    } finally {
      // Reset input
      if (e.target) e.target.value = ""
    }
  }

  const handleExport = (runbook: Runbook) => {
    exportRunbook(runbook)
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Runbooks"
        description="Define step-by-step response plans and link them to alerts or schedules."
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
          <Button onClick={() => setIsCreating(true)} disabled={isCreating}>
            <Plus className="mr-2 h-4 w-4" />
            New Runbook
          </Button>
        </div>
      </PageHeader>

      {isCreating && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle>Create Runbook</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Input
                placeholder="Runbook name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <Input
                placeholder="Short description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Step list</h3>
                  <p className="text-xs text-muted-foreground">
                    Outline the key actions and expected outcomes.
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={addStep}>
                  <Plus className="mr-2 h-3.5 w-3.5" />
                  Add step
                </Button>
              </div>
              <div className="space-y-3">
                {steps.map((step, index) => (
                  <div
                    key={step.id}
                    className="rounded-lg border bg-muted/30 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        Step {index + 1}
                      </span>
                      {steps.length > 1 && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => removeStep(index)}
                          aria-label={`Remove step ${index + 1}`}
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      )}
                    </div>
                    <Input
                      placeholder="Step title"
                      value={step.title}
                      onChange={(event) => updateStep(index, { title: event.target.value })}
                    />
                    <Textarea
                      placeholder="Optional details or links"
                      value={step.detail ?? ""}
                      onChange={(event) => updateStep(index, { detail: event.target.value })}
                      className="min-h-[80px]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold">Alert triggers</h3>
                  <p className="text-xs text-muted-foreground">
                    Link to alerts that should surface this runbook.
                  </p>
                </div>
                <div className="space-y-3">
                  {ALERT_OPTIONS.map((alert) => (
                    <label
                      key={alert.id}
                      className="flex items-start gap-3 rounded-lg border bg-background p-3 hover:bg-accent/30 transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={alertIds.includes(alert.id)}
                        onChange={() => toggleAlert(alert.id)}
                        className="mt-1 h-4 w-4 rounded border-input text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{alert.name}</span>
                          <Badge
                            variant="outline"
                            className={SEVERITY_STYLES[alert.severity]}
                          >
                            {alert.severity}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{alert.description}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold">Schedule triggers</h3>
                  <p className="text-xs text-muted-foreground">
                    Attach schedules that should automatically review this runbook.
                  </p>
                </div>
                <div className="space-y-3">
                  {scheduleOptions.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
                      No schedules yet. Create one in the Scheduler to link it here.
                    </div>
                  ) : (
                    scheduleOptions.map((schedule) => (
                      <label
                        key={schedule.id}
                        className="flex items-center gap-3 rounded-lg border bg-background p-3 hover:bg-accent/30 transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={scheduleIds.includes(schedule.id)}
                          onChange={() => toggleSchedule(schedule.id)}
                          className="h-4 w-4 rounded border-input text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                        <span className="text-sm">{schedule.label}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={resetForm}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={!name.trim()}>
                Create Runbook
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {runbooks.length > 0 && !isCreating && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search runbooks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 w-full md:w-[300px]"
            />
          </div>
        </div>
      )}

      {runbooks.length === 0 && !isCreating ? (
        <EmptyState
          icon={ClipboardList}
          title="No runbooks yet"
          description="Capture response plans with step lists and triggers so teams can respond faster."
          action={
            <Button onClick={() => setIsCreating(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create your first runbook
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {filteredRunbooks.length === 0 && !isCreating ? (
            <div className="text-center py-12 text-muted-foreground">
              No runbooks found matching &quot;{searchQuery}&quot;
            </div>
          ) : (
            filteredRunbooks.map((runbook) => (
              <Card key={runbook.id} className="group">
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-lg">{runbook.name}</CardTitle>
                  {runbook.description && (
                    <p className="text-sm text-muted-foreground mt-1">{runbook.description}</p>
                  )}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-muted-foreground hover:text-foreground"
                    aria-label={`Export runbook ${runbook.name}`}
                    onClick={() => handleExport(runbook)}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-muted-foreground hover:text-primary"
                    aria-label={`Duplicate runbook ${runbook.name}`}
                    onClick={(e) => handleDuplicate(runbook, e)}
                  >
                    <CopyPlus className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={`Delete runbook ${runbook.name}`}
                    onClick={() => removeRunbook(runbook.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold mb-2">Steps</h3>
                  <ol className="list-decimal pl-5 space-y-2 text-sm text-muted-foreground">
                    {runbook.steps.map((step) => (
                      <li key={step.id}>
                        <span className="font-medium text-foreground">{step.title}</span>
                        {step.detail && <p className="text-xs text-muted-foreground">{step.detail}</p>}
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold mb-2">
                      <AlertTriangle className="h-4 w-4 text-accent" />
                      Alert triggers
                    </div>
                    {runbook.alertIds.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No alerts linked.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {runbook.alertIds.map((alertId) => {
                          const alert = alertMap.get(alertId)
                          if (!alert) return null
                          return (
                            <Badge
                              key={alertId}
                              variant="outline"
                              className={SEVERITY_STYLES[alert.severity]}
                            >
                              {alert.name}
                            </Badge>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold mb-2">
                      <CalendarClock className="h-4 w-4 text-primary" />
                      Schedule triggers
                    </div>
                    {runbook.scheduleIds.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No schedules linked.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {runbook.scheduleIds.map((scheduleId) => (
                          <Badge key={scheduleId} variant="secondary">
                            {scheduleMap.get(scheduleId) ?? "Unknown schedule"}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  )
}
