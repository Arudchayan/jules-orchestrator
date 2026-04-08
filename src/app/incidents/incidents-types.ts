export interface Incident {
  id: string
  title: string
  description: string | null
  status: string
  severity: string
  startedAt: string
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
  eventCount: number
  lastEventAt: string | null
}

export interface IncidentEvent {
  id: string
  type: string
  summary: string
  details: string | null
  occurredAt: string
  createdAt: string
  createdBy: {
    id: string
    name: string | null
    email: string
    image: string | null
  } | null
}

export interface IncidentResponse {
  incidents: Incident[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }
}

export type IncidentBadgeVariant = "default" | "secondary" | "destructive" | "outline"

export type SearchableIncident = Incident & { _searchIndex: string }
