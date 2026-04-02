"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  RefreshCw,
  Search,
  Download,
  Upload,
} from "lucide-react"
import { useEffect, useMemo, useState, useRef } from "react"

import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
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
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { exportIncident, importIncident } from "@/lib/data-management"

interface Incident {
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

interface IncidentEvent {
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

interface IncidentResponse {
  incidents: Incident[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }
}

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
})

const STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "investigating", label: "Investigating" },
  { value: "monitoring", label: "Monitoring" },
  { value: "resolved", label: "Resolved" },
]

const SEVERITY_OPTIONS = [
  { value: "sev1", label: "Sev 1" },
  { value: "sev2", label: "Sev 2" },
  { value: "sev3", label: "Sev 3" },
  { value: "sev4", label: "Sev 4" },
]

const EVENT_TYPES = [
  { value: "detection", label: "Detection" },
  { value: "impact", label: "Impact" },
  { value: "mitigation", label: "Mitigation" },
  { value: "update", label: "Update" },
  { value: "communication", label: "Communication" },
  { value: "resolution", label: "Resolution" },
]

const STATUS_BADGE: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  open: "destructive",
  investigating: "secondary",
  monitoring: "outline",
  resolved: "default",
}

const SEVERITY_BADGE: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  sev1: "destructive",
  sev2: "secondary",
  sev3: "outline",
  sev4: "default",
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "--"
  return DATE_TIME_FORMATTER.format(new Date(value))
}

function TimelineEventCard({ event }: { event: IncidentEvent }) {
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

export default function IncidentsPage() {
  const queryClient = useQueryClient()
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [incidentForm, setIncidentForm] = useState({
    title: "",
    description: "",
    status: "open",
    severity: "sev2",
    startedAt: "",
  })

  const [eventForm, setEventForm] = useState({
    type: "update",
    summary: "",
    details: "",
    occurredAt: "",
  })

  const { data, isLoading, refetch } = useQuery<IncidentResponse>({
    queryKey: ["incidents"],
    queryFn: async () => {
      const response = await fetch("/api/incidents")
      if (!response.ok) throw new Error("Failed to fetch incidents")
      return response.json()
    },
    refetchInterval: 60000,
  })

  const incidents = useMemo(() => data?.incidents ?? [], [data])

  type SearchableIncident = Incident & { _searchIndex: string }
  const searchableIncidents: SearchableIncident[] = useMemo(() => {
    return incidents.map((incident) => ({
      ...incident,
      _searchIndex: `${incident.title} ${incident.description || ""} ${incident.status} ${incident.severity}`.toLowerCase(),
    }))
  }, [incidents])

  const filteredIncidents = useMemo(() => {
    if (!searchQuery.trim()) return searchableIncidents
    const query = searchQuery.toLowerCase().trim()
    return searchableIncidents.filter((incident) => incident._searchIndex.includes(query))
  }, [searchableIncidents, searchQuery])

  useEffect(() => {
    if (!selectedIncidentId && filteredIncidents.length > 0) {
      // Use a timeout to avoid synchronous state updates during render
      const timer = setTimeout(() => {
        setSelectedIncidentId(filteredIncidents[0].id)
      }, 0)
      return () => clearTimeout(timer)
    }
  }, [filteredIncidents, selectedIncidentId])

  const selectedIncident = useMemo(
    () => incidents.find((incident) => incident.id === selectedIncidentId) || null,
    [incidents, selectedIncidentId]
  )

  const { data: eventsData, isLoading: eventsLoading } = useQuery<{ events: IncidentEvent[] }>({
    queryKey: ["incident-events", selectedIncidentId],
    queryFn: async () => {
      const response = await fetch(`/api/incidents/${selectedIncidentId}/events`)
      if (!response.ok) throw new Error("Failed to fetch incident events")
      return response.json()
    },
    enabled: Boolean(selectedIncidentId),
  })

  const createIncidentMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: incidentForm.title,
        description: incidentForm.description || undefined,
        status: incidentForm.status,
        severity: incidentForm.severity,
        startedAt: incidentForm.startedAt
          ? new Date(incidentForm.startedAt).toISOString()
          : undefined,
      }

      const response = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!response.ok) throw new Error("Failed to create incident")
      return response.json()
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["incidents"] })
      const previousIncidents = queryClient.getQueryData<IncidentResponse>(["incidents"])

      const payload = {
        title: incidentForm.title,
        description: incidentForm.description || undefined,
        status: incidentForm.status as Incident["status"],
        severity: incidentForm.severity as Incident["severity"],
        startedAt: incidentForm.startedAt
          ? new Date(incidentForm.startedAt)
          : undefined,
      }

      const optimisticIncident: Incident = {
        id: "temp-" + Date.now().toString(),
        title: payload.title,
        description: payload.description || null,
        status: payload.status,
        severity: payload.severity,
        startedAt: (payload.startedAt || new Date()).toISOString(),
        resolvedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        eventCount: 0,
        lastEventAt: null,
      }

      queryClient.setQueryData<IncidentResponse>(["incidents"], (old) => {
        if (!old) return { 
          incidents: [optimisticIncident], 
          pagination: { total: 1, limit: 50, offset: 0, hasMore: false } 
        }
        return {
          ...old,
          incidents: [optimisticIncident, ...old.incidents],
        }
      })

      return { previousIncidents }
    },
    onError: (_error, _variables, context) => {
      if (context?.previousIncidents !== undefined) {
        queryClient.setQueryData(["incidents"], context.previousIncidents)
      } else {
        queryClient.invalidateQueries({ queryKey: ["incidents"] })
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["incidents"] })
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["incidents"] })
      setSelectedIncidentId(result.incident.id)
      setIsCreateOpen(false)
      setIncidentForm({
        title: "",
        description: "",
        status: "open",
        severity: "sev2",
        startedAt: "",
      })
    },
  })

  const createEventMutation = useMutation({
    mutationFn: async () => {
      if (!selectedIncidentId) throw new Error("No incident selected")

      const payload = {
        type: eventForm.type,
        summary: eventForm.summary,
        details: eventForm.details || undefined,
        occurredAt: eventForm.occurredAt
          ? new Date(eventForm.occurredAt).toISOString()
          : undefined,
      }

      const response = await fetch(`/api/incidents/${selectedIncidentId}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!response.ok) throw new Error("Failed to create event")
      return response.json()
    },
    onMutate: async () => {
      if (!selectedIncidentId) return { previousEvents: undefined }
      await queryClient.cancelQueries({ queryKey: ["incident-events", selectedIncidentId] })
      
      const previousEvents = queryClient.getQueryData<{ events: IncidentEvent[] }>([
        "incident-events",
        selectedIncidentId,
      ])

      const optimisticEvent: IncidentEvent = {
        id: "temp-" + Date.now().toString(),
        type: eventForm.type,
        summary: eventForm.summary,
        details: eventForm.details || null,
        occurredAt: (eventForm.occurredAt ? new Date(eventForm.occurredAt) : new Date()).toISOString(),
        createdAt: new Date().toISOString(),
        createdBy: { id: "me", name: "Me", email: "me@example.com", image: null },
      }

      queryClient.setQueryData<{ events: IncidentEvent[] }>(
        ["incident-events", selectedIncidentId],
        (old) => {
          if (!old) return { events: [optimisticEvent] }
          return {
            ...old,
            events: [optimisticEvent, ...old.events],
          }
        }
      )

      return { previousEvents }
    },
    onError: (_error, _variables, context) => {
      if (context?.previousEvents !== undefined && selectedIncidentId) {
        queryClient.setQueryData(
          ["incident-events", selectedIncidentId],
          context.previousEvents
        )
      } else if (selectedIncidentId) {
        queryClient.invalidateQueries({ queryKey: ["incident-events", selectedIncidentId] })
      }
    },
    onSettled: () => {
      if (selectedIncidentId) {
        queryClient.invalidateQueries({ queryKey: ["incident-events", selectedIncidentId] })
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incident-events", selectedIncidentId] })
      queryClient.invalidateQueries({ queryKey: ["incidents"] })
      setEventForm({
        type: "update",
        summary: "",
        details: "",
        occurredAt: "",
      })
    },
  })

  const importIncidentMutation = useMutation({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mutationFn: async (parsedData: any) => {
      const response = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: parsedData.title,
          description: parsedData.description,
          status: parsedData.status,
          severity: parsedData.severity,
          startedAt: parsedData.startedAt,
        }),
      });

      if (!response.ok) throw new Error("Failed to create incident from import");
      const { incident } = await response.json();

      // If we have events in the import, try to create them concurrently
      if (parsedData.timelineEvents && Array.isArray(parsedData.timelineEvents)) {
          const eventPromises = parsedData.timelineEvents
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              .filter((ev: any) => ev.type !== "created")
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              .map((ev: any) =>
                  fetch(`/api/incidents/${incident.id}/events`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                          type: ev.type,
                          summary: ev.summary,
                          details: ev.details,
                          occurredAt: ev.occurredAt,
                      }),
                  }).catch(err => console.error("Failed to import event:", err))
              );

          await Promise.all(eventPromises);
      }

      return incident;
    },
    onSuccess: (incident) => {
      queryClient.invalidateQueries({ queryKey: ["incidents"] });
      setSelectedIncidentId(incident.id);
      toast.success("Incident imported successfully");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to import incident");
    }
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string
        const result = importIncident(content)
        if (result.success && result.incidentData) {
            // Append (Imported) to title
            const importedData = {
                ...result.incidentData,
                title: `${result.incidentData.title} (Imported)`
            };
            importIncidentMutation.mutate(importedData)
        } else {
            toast.error(result.message)
        }
      } catch (_error) {
        toast.error("Failed to parse file")
      }
    }
    reader.readAsText(file)
    // Reset input
    e.target.value = ""
  }

  const timelineEvents = eventsData?.events ?? []

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Incident Timeline"
        description="Capture key milestones as incidents unfold, then build postmortems from the timeline."
      >
        <div className="flex gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  Manage
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => refetch()}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Refresh
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
                  <Upload className="mr-2 h-4 w-4" />
                  Import Incident
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    if (selectedIncident) {
                      const exportData = {
                        ...selectedIncident,
                        timelineEvents
                      };
                      exportIncident(exportData)
                    } else {
                      toast.error("Select an incident to export")
                    }
                  }}
                  disabled={!selectedIncident || eventsLoading}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Export Selected
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button size="sm" onClick={() => setIsCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New Incident
            </Button>
        </div>
        <input
          type="file"
          accept=".json"
          ref={fileInputRef}
          style={{ display: "none" }}
          onChange={handleFileChange}
        />
      </PageHeader>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_2fr]">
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
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
            {isLoading ? (
              <div className="flex items-center justify-center py-10">
                <Spinner className="h-6 w-6" />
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
                    onClick={() => setSelectedIncidentId(incident.id)}
                    className={`w-full rounded-lg border p-3 text-left transition hover:bg-accent/50 ${
                      selectedIncidentId === incident.id
                        ? "border-primary/50 bg-accent"
                        : "border-border"
                    }`}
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

        <div className="space-y-6">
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
                  <div className="flex items-center justify-center py-10">
                    <Spinner className="h-6 w-6" />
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
                    createEventMutation.mutate()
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
                          setEventForm((prev) => ({ ...prev, type: event.target.value }))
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
                          setEventForm((prev) => ({ ...prev, occurredAt: event.target.value }))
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
                        setEventForm((prev) => ({ ...prev, summary: event.target.value }))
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
                        setEventForm((prev) => ({ ...prev, details: event.target.value }))
                      }
                      rows={4}
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" disabled={createEventMutation.isPending}>
                      {createEventMutation.isPending ? "Saving..." : "Capture event"}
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
        </div>
      </div>

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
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
              createIncidentMutation.mutate()
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="incident-title">Title</Label>
              <Input
                id="incident-title"
                placeholder="Payment API errors in production"
                value={incidentForm.title}
                onChange={(event) =>
                  setIncidentForm((prev) => ({ ...prev, title: event.target.value }))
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
                  setIncidentForm((prev) => ({ ...prev, description: event.target.value }))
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
                    setIncidentForm((prev) => ({ ...prev, status: event.target.value }))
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
                    setIncidentForm((prev) => ({ ...prev, severity: event.target.value }))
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
                  setIncidentForm((prev) => ({ ...prev, startedAt: event.target.value }))
                }
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createIncidentMutation.isPending}>
                {createIncidentMutation.isPending ? "Creating..." : "Create incident"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
