import { Badge } from "@/components/ui/badge"

import { formatDateTime } from "../incidents-format"
import type { IncidentEvent } from "../incidents-types"

export function TimelineEventCard({ event }: { event: IncidentEvent }) {
  return (
    <div className="relative flex gap-4">
      <div className="flex flex-col items-center">
        <div className="h-3 w-3 rounded-full bg-primary" />
        <div className="mt-1 h-full w-px bg-border" />
      </div>
      <div className="flex-1 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="capitalize">
            {event.type}
          </Badge>
          <span className="text-sm text-muted-foreground">
            {formatDateTime(event.occurredAt)}
          </span>
          {event.createdBy && (
            <span className="text-xs text-muted-foreground">
              by {event.createdBy.name || event.createdBy.email}
            </span>
          )}
        </div>
        <h4 className="mt-2 font-medium">{event.summary}</h4>
        {event.details && (
          <p className="mt-1 text-sm text-muted-foreground">{event.details}</p>
        )}
      </div>
    </div>
  )
}
