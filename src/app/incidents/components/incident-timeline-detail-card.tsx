import { Clock } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import { SEVERITY_BADGE, STATUS_BADGE } from "../incidents-constants"
import { formatDateTime } from "../incidents-format"
import type { Incident, IncidentEvent } from "../incidents-types"

import { TimelineEventCard } from "./timeline-event-card"

type IncidentTimelineDetailCardProps = {
  selectedIncident: Incident | null
  eventsLoading: boolean
  timelineEvents: IncidentEvent[]
}

export function IncidentTimelineDetailCard({
  selectedIncident,
  eventsLoading,
  timelineEvents,
}: IncidentTimelineDetailCardProps) {
  return (
    <Card>
      <CardContent className="p-3 md:p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">
              {selectedIncident ? selectedIncident.title : "Select an incident"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {selectedIncident
                ? selectedIncident.description || "No description provided."
                : "Choose an incident to review timeline activity."}
            </p>
          </div>
          {selectedIncident && (
            <div className="flex flex-col items-end gap-2 text-sm">
              <Badge variant={STATUS_BADGE[selectedIncident.status] || "secondary"} className="capitalize">
                {selectedIncident.status}
              </Badge>
              <Badge variant={SEVERITY_BADGE[selectedIncident.severity] || "outline"}>
                {selectedIncident.severity.toUpperCase()}
              </Badge>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                {formatDateTime(selectedIncident.startedAt)}
              </span>
            </div>
          )}
        </div>
        <div className="mt-6">
          {eventsLoading ? (
            <div className="space-y-2 py-4" aria-busy="true" aria-label="Loading timeline">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : timelineEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No timeline events yet. Capture the first event below.
            </div>
          ) : (
            <div className="space-y-2">
              {timelineEvents.map((event) => (
                <TimelineEventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
