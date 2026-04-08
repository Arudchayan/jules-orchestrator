"use client"

import { AlertCircle, Save } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { Workflow } from "@/lib/store"
import { CRON_PRESETS } from "../scheduler-constants"
import { formatDateTime } from "../scheduler-format"

type SchedulerJobFormProps = {
  editingJobId: string | null
  workflows: Workflow[]
  workflowId: string
  onWorkflowIdChange: (value: string) => void
  cron: string
  onCronChange: (value: string) => void
  cronDescription: string
  nextRuns: string[]
  onCancel: () => void
  onSave: () => void
}

export function SchedulerJobForm({
  editingJobId,
  workflows,
  workflowId,
  onWorkflowIdChange,
  cron,
  onCronChange,
  cronDescription,
  nextRuns,
  onCancel,
  onSave,
}: SchedulerJobFormProps) {
  return (
    <div className="p-6 rounded-xl border bg-card text-card-foreground shadow-sm space-y-4 animate-in fade-in slide-in-from-top-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">
          {editingJobId ? "Edit Scheduled Job" : "Schedule New Job"}
        </h3>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-xs text-muted-foreground mb-1.5 block">
            Target Workflow
          </label>
          <select
            value={workflowId}
            onChange={(e) => onWorkflowIdChange(e.target.value)}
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
          <label className="text-xs text-muted-foreground mb-1.5 block">
            Cron Schedule
          </label>
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                value={cron}
                onChange={(e) => onCronChange(e.target.value)}
                placeholder="e.g. 0 0 * * *"
              />
            </div>
            <Select
              value={CRON_PRESETS.find((p) => p.value === cron)?.value || "custom"}
              onValueChange={(val) => {
                if (val !== "custom") onCronChange(val)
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
            {cronDescription ? (
              <p className="text-xs font-medium text-primary mb-0.5">
                {cronDescription}
              </p>
            ) : null}
            <p className="text-[10px] text-muted-foreground/70">
              Format: Minute Hour Day Month Weekday
            </p>
          </div>
        </div>
      </div>

      <div className="border-t pt-4">
        <label className="text-xs text-muted-foreground mb-2 block font-medium">
          Schedule Preview
        </label>
        <div className="bg-muted/30 rounded-lg p-3">
          {nextRuns.length > 0 ? (
            <ul className="space-y-1.5">
              {nextRuns.map((run, i) => (
                <li
                  key={i}
                  className="text-xs text-muted-foreground flex justify-between items-center"
                >
                  <span className="opacity-70">Run #{i + 1}</span>
                  <span className="font-mono text-foreground">
                    {formatDateTime(run)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-center gap-2 text-xs text-muted-foreground/70 italic">
              <AlertCircle className="h-3 w-3" />
              {cron
                ? "Invalid cron expression or no upcoming runs found."
                : "Enter a cron expression to see preview."}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" onClick={onSave}>
          <Save className="mr-2 h-4 w-4" />
          {editingJobId ? "Update Job" : "Schedule Job"}
        </Button>
      </div>
    </div>
  )
}
