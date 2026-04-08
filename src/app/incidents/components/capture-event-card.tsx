import { CheckCircle2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { EVENT_TYPES } from "../incidents-constants"
import type { Incident } from "../incidents-types"

export type EventFormState = {
  type: string
  summary: string
  details: string
  occurredAt: string
}

type CaptureEventCardProps = {
  selectedIncident: Incident | null
  eventForm: EventFormState
  onEventFormChange: (updater: (prev: EventFormState) => EventFormState) => void
  onSubmit: () => void
  isSubmitting: boolean
}

export function CaptureEventCard({
  selectedIncident,
  eventForm,
  onEventFormChange,
  onSubmit,
  isSubmitting,
}: CaptureEventCardProps) {
  return (
    <Card>
      <CardContent className="p-3 md:p-5">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Capture Timeline Event</h3>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Log detection, impact, mitigation, and communications as they happen.
        </p>

        {selectedIncident ? (
          <form
            className="mt-4 space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              onSubmit()
            }}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="event-type">Event type</Label>
                <select
                  id="event-type"
                  className="h-10 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  value={eventForm.type}
                  onChange={(event) =>
                    onEventFormChange((prev) => ({ ...prev, type: event.target.value }))
                  }
                >
                  {EVENT_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="event-occurred">Occurred at</Label>
                <Input
                  id="event-occurred"
                  type="datetime-local"
                  value={eventForm.occurredAt}
                  onChange={(event) =>
                    onEventFormChange((prev) => ({ ...prev, occurredAt: event.target.value }))
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="event-summary">Summary</Label>
              <Input
                id="event-summary"
                placeholder="Short summary of the update"
                value={eventForm.summary}
                onChange={(event) =>
                  onEventFormChange((prev) => ({ ...prev, summary: event.target.value }))
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="event-details">Details</Label>
              <Textarea
                id="event-details"
                placeholder="Add context, impact, or mitigation details"
                value={eventForm.details}
                onChange={(event) =>
                  onEventFormChange((prev) => ({ ...prev, details: event.target.value }))
                }
                rows={4}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Capture event"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
            Select an incident to capture timeline events.
          </div>
        )}
      </CardContent>
    </Card>
  )
}
