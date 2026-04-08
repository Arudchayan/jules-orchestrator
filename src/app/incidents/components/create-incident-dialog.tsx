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
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { SEVERITY_OPTIONS, STATUS_OPTIONS } from "../incidents-constants"

export type IncidentFormState = {
  title: string
  description: string
  status: string
  severity: string
  startedAt: string
}

type CreateIncidentDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  incidentForm: IncidentFormState
  onIncidentFormChange: (updater: (prev: IncidentFormState) => IncidentFormState) => void
  onSubmit: () => void
  isSubmitting: boolean
}

export function CreateIncidentDialog({
  open,
  onOpenChange,
  incidentForm,
  onIncidentFormChange,
  onSubmit,
  isSubmitting,
}: CreateIncidentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New Incident</DialogTitle>
          <DialogDescription>
            Start tracking an incident so the timeline captures key events.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="incident-title">Title</Label>
            <Input
              id="incident-title"
              placeholder="Payment API errors in production"
              value={incidentForm.title}
              onChange={(event) =>
                onIncidentFormChange((prev) => ({ ...prev, title: event.target.value }))
              }
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="incident-description">Description</Label>
            <Textarea
              id="incident-description"
              placeholder="Brief context on scope and impact"
              value={incidentForm.description}
              onChange={(event) =>
                onIncidentFormChange((prev) => ({ ...prev, description: event.target.value }))
              }
              rows={3}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="incident-status">Status</Label>
              <select
                id="incident-status"
                className="h-10 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={incidentForm.status}
                onChange={(event) =>
                  onIncidentFormChange((prev) => ({ ...prev, status: event.target.value }))
                }
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="incident-severity">Severity</Label>
              <select
                id="incident-severity"
                className="h-10 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={incidentForm.severity}
                onChange={(event) =>
                  onIncidentFormChange((prev) => ({ ...prev, severity: event.target.value }))
                }
              >
                {SEVERITY_OPTIONS.map((severity) => (
                  <option key={severity.value} value={severity.value}>
                    {severity.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="incident-start">Start time</Label>
            <Input
              id="incident-start"
              type="datetime-local"
              value={incidentForm.startedAt}
              onChange={(event) =>
                onIncidentFormChange((prev) => ({ ...prev, startedAt: event.target.value }))
              }
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create incident"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
