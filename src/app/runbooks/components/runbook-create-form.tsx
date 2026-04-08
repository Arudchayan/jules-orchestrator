"use client"

import { Plus, Trash2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { RunbookStep } from "@/lib/store"

import { ALERT_OPTIONS, SEVERITY_STYLES } from "../runbooks-constants"
import type { ScheduleOption } from "../runbooks-types"

type RunbookCreateFormProps = {
  name: string
  description: string
  steps: RunbookStep[]
  alertIds: string[]
  scheduleIds: string[]
  scheduleOptions: ScheduleOption[]
  onNameChange: (value: string) => void
  onDescriptionChange: (value: string) => void
  onAddStep: () => void
  onRemoveStep: (index: number) => void
  onUpdateStep: (index: number, updates: Partial<RunbookStep>) => void
  onToggleAlert: (id: string) => void
  onToggleSchedule: (id: string) => void
  onCancel: () => void
  onCreate: () => void
}

export function RunbookCreateForm({
  name,
  description,
  steps,
  alertIds,
  scheduleIds,
  scheduleOptions,
  onNameChange,
  onDescriptionChange,
  onAddStep,
  onRemoveStep,
  onUpdateStep,
  onToggleAlert,
  onToggleSchedule,
  onCancel,
  onCreate,
}: RunbookCreateFormProps) {
  return (
    <Card className="border-primary/40">
      <CardHeader>
        <CardTitle>Create Runbook</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Input
            placeholder="Runbook name"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
          />
          <Input
            placeholder="Short description"
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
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
            <Button size="sm" variant="outline" onClick={onAddStep}>
              <Plus className="mr-2 h-3.5 w-3.5" />
              Add step
            </Button>
          </div>
          <div className="space-y-3">
            {steps.map((step, index) => (
              <div key={step.id} className="rounded-lg border bg-muted/30 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Step {index + 1}
                  </span>
                  {steps.length > 1 && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => onRemoveStep(index)}
                      aria-label={`Remove step ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  )}
                </div>
                <Input
                  placeholder="Step title"
                  value={step.title}
                  onChange={(event) => onUpdateStep(index, { title: event.target.value })}
                />
                <Textarea
                  placeholder="Optional details or links"
                  value={step.detail ?? ""}
                  onChange={(event) => onUpdateStep(index, { detail: event.target.value })}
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
                    onChange={() => onToggleAlert(alert.id)}
                    className="mt-1 h-4 w-4 rounded border-input text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{alert.name}</span>
                      <Badge variant="outline" className={SEVERITY_STYLES[alert.severity]}>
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
                      onChange={() => onToggleSchedule(schedule.id)}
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
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onCreate} disabled={!name.trim()}>
            Create Runbook
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
