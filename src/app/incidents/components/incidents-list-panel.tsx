import { AlertTriangle, Search } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"

import { SEVERITY_BADGE, STATUS_BADGE } from "../incidents-constants"
import { formatDateTime } from "../incidents-format"
import type { Incident, SearchableIncident } from "../incidents-types"

type IncidentsListPanelProps = {
  isLoading: boolean
  incidents: Incident[]
  filteredIncidents: SearchableIncident[]
  searchQuery: string
  onSearchQueryChange: (value: string) => void
  selectedIncidentId: string | null
  onSelectIncident: (id: string) => void
}

export function IncidentsListPanel({
  isLoading,
  incidents,
  filteredIncidents,
  searchQuery,
  onSearchQueryChange,
  selectedIncidentId,
  onSelectIncident,
}: IncidentsListPanelProps) {
  return (
    <Card>
      <CardContent className="p-3 md:p-4">
        <div className="mb-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold">Active Incidents</h2>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search incidents..."
              aria-label="Search incidents"
              className="w-full pl-9 bg-background"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
            />
          </div>
        </div>
        {isLoading ? (
          <div className="space-y-3 py-2" aria-busy="true" aria-label="Loading incidents">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-4 w-[min(100%,14rem)]" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : incidents.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No incidents yet. Create one to start capturing timeline events.
          </div>
        ) : filteredIncidents.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No incidents match your search.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredIncidents.map((incident) => (
              <button
                key={incident.id}
                type="button"
                onClick={() => onSelectIncident(incident.id)}
                className={`w-full rounded-lg border p-3 text-left transition hover:bg-accent/50 ${selectedIncidentId === incident.id ? "bg-accent border-primary" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{incident.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Started {formatDateTime(incident.startedAt)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant={STATUS_BADGE[incident.status] || "secondary"} className="capitalize">
                      {incident.status}
                    </Badge>
                    <Badge variant={SEVERITY_BADGE[incident.severity] || "outline"}>
                      {incident.severity.toUpperCase()}
                    </Badge>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{incident.eventCount} events</span>
                  <span>Last update {formatDateTime(incident.lastEventAt)}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
