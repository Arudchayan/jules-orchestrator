"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { exportIncident, importIncident } from "@/lib/data-management"

import { CaptureEventCard } from "./components/capture-event-card"
import { CreateIncidentDialog } from "./components/create-incident-dialog"
import { IncidentTimelineDetailCard } from "./components/incident-timeline-detail-card"
import { IncidentsListPanel } from "./components/incidents-list-panel"
import { IncidentsPageActions } from "./components/incidents-page-actions"
import type { Incident, IncidentEvent, IncidentResponse, SearchableIncident } from "./incidents-types"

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

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery<IncidentResponse>({
    queryKey: ["incidents"],
    queryFn: async () => {
      const response = await fetch("/api/incidents")
      if (!response.ok) throw new Error("Failed to fetch incidents")
      return response.json()
    },
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
  })

  const incidents = useMemo(() => data?.incidents ?? [], [data])

  const searchableIncidents: SearchableIncident[] = useMemo(() => {
    return incidents.map((incident) => ({
      ...incident,
      _searchIndex: `${incident.title}`.toLowerCase(),
    }))
  }, [incidents])

  const filteredIncidents = useMemo(() => {
    if (!searchQuery.trim()) return searchableIncidents
    const query = searchQuery.toLowerCase().trim()
    return searchableIncidents.filter((incident) => incident._searchIndex.includes(query))
  }, [searchableIncidents, searchQuery])

  useEffect(() => {
    if (!selectedIncidentId && filteredIncidents.length > 0) {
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
      const previous = queryClient.getQueryData<IncidentResponse>(["incidents"])

      const optimisticIncident: Incident = {
        id: "temp-" + Date.now().toString(),
        title: incidentForm.title,
        description: incidentForm.description || null,
        status: incidentForm.status,
        severity: incidentForm.severity,
        startedAt: incidentForm.startedAt ? new Date(incidentForm.startedAt).toISOString() : new Date().toISOString(),
        resolvedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        eventCount: 0,
        lastEventAt: null,
      }

      queryClient.setQueryData<IncidentResponse>(["incidents"], (old) => {
        if (!old)
          return {
            incidents: [optimisticIncident],
            pagination: { total: 1, limit: 50, offset: 0, hasMore: false },
          }
        return {
          ...old,
          incidents: [optimisticIncident, ...old.incidents],
        }
      })

      return { previous }
    },
    onError: (error, _variables, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(["incidents"], context.previous)
      } else {
        queryClient.invalidateQueries({ queryKey: ["incidents"] })
      }
      toast.error(error instanceof Error ? error.message : "Failed to create incident")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["incidents"] })
    },
    onSuccess: (result) => {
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
      if (!selectedIncidentId) return { previous: undefined }
      await queryClient.cancelQueries({ queryKey: ["incident-events", selectedIncidentId] })

      const previous = queryClient.getQueryData<{ events: IncidentEvent[] }>(["incident-events", selectedIncidentId])

      const optimisticEvent: IncidentEvent = {
        id: "temp-" + Date.now().toString(),
        type: eventForm.type,
        summary: eventForm.summary,
        details: eventForm.details || null,
        occurredAt: (eventForm.occurredAt ? new Date(eventForm.occurredAt) : new Date()).toISOString(),
        createdAt: new Date().toISOString(),
        createdBy: {
          id: "temp-user",
          name: "You",
          email: "",
          image: null,
        },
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

      return { previous }
    },
    onError: (error, _variables, context) => {
      if (context?.previous !== undefined && selectedIncidentId) {
        queryClient.setQueryData(["incident-events", selectedIncidentId], context.previous)
      } else if (selectedIncidentId) {
        queryClient.invalidateQueries({ queryKey: ["incident-events", selectedIncidentId] })
      }
      toast.error(error instanceof Error ? error.message : "Failed to create event")
    },
    onSettled: () => {
      if (selectedIncidentId) {
        queryClient.invalidateQueries({ queryKey: ["incident-events", selectedIncidentId] })
        queryClient.invalidateQueries({ queryKey: ["incidents"] })
      }
    },
    onSuccess: () => {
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
      })

      if (!response.ok) throw new Error("Failed to create incident from import")
      const { incident } = await response.json()

      if (parsedData.timelineEvents && Array.isArray(parsedData.timelineEvents)) {
        const eventPromises = parsedData.timelineEvents
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .filter((ev: any) => ev.type !== "created")
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((ev: any) =>
            fetch(`/api/incidents/${selectedIncidentId}/events`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                type: ev.type,
                summary: ev.summary,
                details: ev.details,
                occurredAt: ev.occurredAt,
              }),
            }).catch((err) => console.error("Failed to import event:", err))
          )

        await Promise.all(eventPromises)
      }

      return incident
    },
    onSuccess: (incident) => {
      queryClient.invalidateQueries({ queryKey: ["incidents"] })
      setSelectedIncidentId(incident.id)
      toast.success("Incident imported successfully")
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to import incident")
    },
  })

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string
        const result = importIncident(content)
        if (result.success && result.incidentData) {
          const importedData = {
            ...result.incidentData,
            title: `${result.incidentData.title} (Imported)`,
          }
          importIncidentMutation.mutate(importedData)
        } else {
          toast.error(result.message)
        }
      } catch (_error) {
        toast.error("Failed to parse file")
      }
    }
    reader.readAsText(file)
    e.target.value = ""
  }

  const timelineEvents = eventsData?.events ?? []

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <IncidentsPageActions
        fileInputRef={fileInputRef}
        onRefresh={() => refetch()}
        onImportClick={() => fileInputRef.current?.click()}
        onExportSelected={() => {
          if (selectedIncident) {
            const exportData = {
              ...selectedIncident,
              timelineEvents,
            }
            exportIncident(exportData)
          } else {
            toast.error("Select an incident to export")
          }
        }}
        exportDisabled={!selectedIncident || eventsLoading}
        onNewIncident={() => setIsCreateOpen(true)}
        onFileChange={handleFileChange}
      />

      {isError && (
        <Card className="border-destructive/50 bg-destructive/10" role="alert">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-destructive">
              {error instanceof Error ? error.message : "Failed to load incidents"}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_2fr]">
        <IncidentsListPanel
          isLoading={isLoading}
          incidents={incidents}
          filteredIncidents={filteredIncidents}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          selectedIncidentId={selectedIncidentId}
          onSelectIncident={setSelectedIncidentId}
        />

        <div className="space-y-6">
          <IncidentTimelineDetailCard
            selectedIncident={selectedIncident}
            eventsLoading={eventsLoading}
            timelineEvents={timelineEvents}
          />

          <CaptureEventCard
            selectedIncident={selectedIncident}
            eventForm={eventForm}
            onEventFormChange={setEventForm}
            onSubmit={() => createEventMutation.mutate()}
            isSubmitting={createEventMutation.isPending}
          />
        </div>
      </div>

      <CreateIncidentDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        incidentForm={incidentForm}
        onIncidentFormChange={setIncidentForm}
        onSubmit={() => createIncidentMutation.mutate()}
        isSubmitting={createIncidentMutation.isPending}
      />
    </div>
  )
}
