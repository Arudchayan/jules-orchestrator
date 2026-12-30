"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, Search } from "lucide-react"
import { useMemo, useState } from "react"
import { toast } from "sonner"

import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"

import { ActiveIntegrationCard } from "./components/active-integration-card"
import { AvailableIntegrationsSection } from "./components/available-integrations-section"
import { ConnectIntegrationDialog } from "./components/connect-integration-dialog"
import { DeleteIntegrationDialog } from "./components/delete-integration-dialog"
import { SelectIntegrationTypeDialog } from "./components/select-integration-type-dialog"
import { getApiErrorMessage } from "@/lib/api-client"
import { INTEGRATION_TYPES, INTEGRATION_TYPES_MAP } from "./integration-catalog"
import type { FormValue, Integration, IntegrationTypeDefinition } from "./types"

export default function IntegrationsPage() {
  const queryClient = useQueryClient()
  const [isAddingNew, setIsAddingNew] = useState(false)
  const [selectedType, setSelectedType] = useState<string | null>(null)
  const [formData, setFormData] = useState<Record<string, FormValue>>({})
  const [integrationName, setIntegrationName] = useState("")
  const [integrationToDelete, setIntegrationToDelete] = useState<Integration | null>(null)
  const [revealedFields, setRevealedFields] = useState<Record<string, boolean>>({})
  const [secretScopes, setSecretScopes] = useState<string[]>([])
  const [rotationReminderDays, setRotationReminderDays] = useState("90")
  const [searchQuery, setSearchQuery] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [connectedIntegrationId, setConnectedIntegrationId] = useState<string | null>(null)

  const { data, isPending, isError, error, refetch, isFetching } = useQuery<{ integrations: Integration[] }>({
    queryKey: ["integrations"],
    queryFn: async () => {
      const response = await fetch("/api/integrations")
      if (!response.ok) throw new Error(await getApiErrorMessage(response, "Failed to fetch integrations"))
      return response.json()
    },
    refetchIntervalInBackground: false,
  })

  const resetForm = () => {
    setIsAddingNew(false)
    setSelectedType(null)
    setFormData({})
    setIntegrationName("")
    setRevealedFields({})
    setSecretScopes([])
    setRotationReminderDays("90")
    setConnectedIntegrationId(null)
  }

  const createMutation = useMutation({
    mutationFn: async (payload: { type: string; name: string; config: Record<string, unknown> }) => {
      const response = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!response.ok) throw new Error(await getApiErrorMessage(response, "Failed to create integration"))
      return response.json()
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ["integrations"] })
      const previous = queryClient.getQueryData<{ integrations: Integration[] }>(["integrations"])

      const optimisticIntegration: Integration = {
        id: "temp-" + Date.now().toString(),
        type: payload.type,
        name: payload.name,
        isActive: true,
        createdAt: new Date().toISOString(),
        config: {},
        lastSyncAt: null,
        _count: { events: 0 },
      }

      queryClient.setQueryData<{ integrations: Integration[] }>(["integrations"], (old) => {
        if (!old) return { integrations: [optimisticIntegration] }
        return {
          ...old,
          integrations: [...old.integrations, optimisticIntegration],
        }
      })

      return { previous }
    },
    onError: (err, _variables, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(["integrations"], context.previous)
      } else {
        queryClient.invalidateQueries({ queryKey: ["integrations"] })
      }
      toast.error(err instanceof Error ? err.message : "Failed to create integration")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
    },
    onSuccess: (result) => {
      setConnectedIntegrationId(result.integration.id)
      toast.success("Integration connected")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/integrations/${id}`, { method: "DELETE" })
      if (!response.ok) throw new Error(await getApiErrorMessage(response, "Failed to delete integration"))
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["integrations"] })
      const previous = queryClient.getQueryData<{ integrations: Integration[] }>(["integrations"])
      if (previous) {
        queryClient.setQueryData<{ integrations: Integration[] }>(["integrations"], {
          integrations: previous.integrations.filter((i) => i.id !== id),
        })
      }
      return { previous }
    },
    onError: (err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["integrations"], context.previous)
      }
      toast.error(err instanceof Error ? err.message : "Failed to delete integration")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
    },
    onSuccess: () => {
      toast.success("Integration deleted")
    },
  })

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const response = await fetch(`/api/integrations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      })
      if (!response.ok) throw new Error(await getApiErrorMessage(response, "Failed to update integration"))
    },
    onMutate: async ({ id, isActive }) => {
      await queryClient.cancelQueries({ queryKey: ["integrations"] })
      const previous = queryClient.getQueryData<{ integrations: Integration[] }>(["integrations"])

      queryClient.setQueryData<{ integrations: Integration[] }>(["integrations"], (old) => {
        if (!old) return old
        return {
          ...old,
          integrations: old.integrations.map((i) => (i.id === id ? { ...i, isActive } : i)),
        }
      })

      return { previous }
    },
    onError: (err, _variables, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(["integrations"], context.previous)
      } else {
        queryClient.invalidateQueries({ queryKey: ["integrations"] })
      }
      toast.error(err instanceof Error ? err.message : "Failed to update integration")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
    },
    onSuccess: () => {
      toast.success("Integration updated")
    },
  })

  const testConnectionMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/integrations/${id}/test`, { method: "POST" })
      if (!response.ok) throw new Error(await getApiErrorMessage(response, "Connection test failed"))
      return response.json() as Promise<{ ok: boolean; message: string }>
    },
    onSuccess: (result) => {
      if (result.ok) {
        toast.success("Connection test passed", { description: result.message })
      } else {
        toast.warning("Connection test needs attention", { description: result.message })
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Connection test failed")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
    },
  })

  const handleCreate = () => {
    if (!selectedType || !integrationName) return
    const rotationDays = Number(rotationReminderDays)
    const rotationValue = Number.isFinite(rotationDays) && rotationDays > 0 ? rotationDays : undefined
    createMutation.mutate({
      type: selectedType,
      name: integrationName,
      config: {
        ...formData,
        secretScopes,
        rotationReminderDays: rotationValue,
      },
    })
  }

  const selectedTypeInfo = INTEGRATION_TYPES_MAP.get(selectedType ?? "")

  const integrations = useMemo(() => data?.integrations ?? [], [data?.integrations])

  const searchableIntegrations = useMemo(() => {
    return integrations.map((integration) => {
      const typeInfo = INTEGRATION_TYPES_MAP.get(integration.type)
      const typeName = typeInfo?.name || integration.type
      return {
        ...integration,
        _searchIndex: (integration.name + " " + typeName).toLowerCase(),
      }
    })
  }, [integrations])

  const filteredIntegrations = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableIntegrations.filter((integration) => integration._searchIndex.includes(query))
  }, [searchableIntegrations, searchQuery])

  const searchableIntegrationTypes = useMemo(() => {
    return INTEGRATION_TYPES.map((type) => ({
      ...type,
      _searchIndex: (type.name + " " + type.description + " " + type.category.replace(/_/g, " ")).toLowerCase(),
    }))
  }, [])

  const categoryOptions = useMemo(() => {
    const categoryCounts = new Map<string, number>()
    for (const type of INTEGRATION_TYPES) {
      categoryCounts.set(type.category, (categoryCounts.get(type.category) || 0) + 1)
    }

    const options = [
      { value: "all", label: "All", count: INTEGRATION_TYPES.length },
    ]

    for (const [category, count] of categoryCounts.entries()) {
      options.push({
        value: category,
        label: category.replace(/_/g, " "),
        count,
      })
    }

    return options
  }, [])

  const filteredIntegrationTypes = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableIntegrationTypes.filter((type) => {
      const matchesSearch = type._searchIndex.includes(query)
      const matchesCategory = categoryFilter === "all" || type.category === categoryFilter
      return matchesSearch && matchesCategory
    })
  }, [categoryFilter, searchableIntegrationTypes, searchQuery])

  const groupedByCategory: Record<string, IntegrationTypeDefinition[]> = {}
  for (const type of filteredIntegrationTypes) {
    if (!groupedByCategory[type.category]) groupedByCategory[type.category] = []
    groupedByCategory[type.category].push(type)
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader title="Integrations">
        <Button onClick={() => setIsAddingNew(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Integration
        </Button>
      </PageHeader>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search integrations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 w-full md:w-[300px]"
          />
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Filter integration categories">
        {categoryOptions.map((category) => (
          <Button
            key={category.value}
            type="button"
            variant={categoryFilter === category.value ? "default" : "outline"}
            size="sm"
            className="shrink-0 capitalize"
            onClick={() => setCategoryFilter(category.value)}
          >
            {category.label}
            <span className="ml-2 rounded-full bg-background/20 px-1.5 text-xs">{category.count}</span>
          </Button>
        ))}
      </div>

      {isPending && data === undefined && (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
          aria-label="Loading workspace integrations"
        >
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-12 w-12 rounded-xl" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-[66%]" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {isError && (
        <Card className="border-destructive/50 bg-destructive/10" role="alert" aria-live="polite">
          <CardContent className="space-y-3 p-4">
            <p className="text-sm font-medium text-destructive">Failed to load integrations</p>
            <p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : "Unknown error"}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {integrations.length > 0 && filteredIntegrations.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Active Integrations</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredIntegrations.map((integration) => (
              <ActiveIntegrationCard
                key={integration.id}
                integration={integration}
                onToggleActive={(id, isActive) => toggleMutation.mutate({ id, isActive })}
                onRequestDelete={setIntegrationToDelete}
            onTestConnection={(id) => testConnectionMutation.mutate(id)}
            isTestingConnection={testConnectionMutation.variables === integration.id && testConnectionMutation.isPending}
              />
            ))}
          </div>
        </div>
      )}

      <AvailableIntegrationsSection
        groupedByCategory={groupedByCategory}
        integrations={integrations}
        categoryFilter={categoryFilter}
        onClearFilters={() => {
          setSearchQuery("")
          setCategoryFilter("all")
        }}
        onChooseType={(type, defaultName) => {
          setSelectedType(type)
          setIntegrationName(defaultName)
          setIsAddingNew(true)
        }}
      />

      {searchQuery && filteredIntegrations.length === 0 && Object.keys(groupedByCategory).length === 0 && (
        <EmptyState
          icon={Search}
          title="No results found"
          description={`We couldn't find any integrations matching "${searchQuery}".`}
          action={
            <Button variant="outline" className="rounded-xl" onClick={() => setSearchQuery("")}>
              Clear search
            </Button>
          }
        />
      )}

      <ConnectIntegrationDialog
        open={isAddingNew && !!selectedType}
        onDismiss={resetForm}
        selectedTypeInfo={selectedTypeInfo}
        integrationName={integrationName}
        onIntegrationNameChange={setIntegrationName}
        formData={formData}
        onFormDataChange={(updater) => setFormData(updater)}
        revealedFields={revealedFields}
        onToggleRevealField={(key) =>
          setRevealedFields((prev) => ({
            ...prev,
            [key]: !prev[key],
          }))
        }
        secretScopes={secretScopes}
        onToggleSecretScope={(value) =>
          setSecretScopes((prev) =>
            prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
          )
        }
        rotationReminderDays={rotationReminderDays}
        onRotationReminderDaysChange={setRotationReminderDays}
        onCancel={resetForm}
        onConnect={handleCreate}
        isConnectPending={createMutation.isPending}
        connectedIntegrationId={connectedIntegrationId}
        onTestConnection={(id) => testConnectionMutation.mutate(id)}
        isTestConnectionPending={
          testConnectionMutation.variables === connectedIntegrationId && testConnectionMutation.isPending
        }
      />

      <SelectIntegrationTypeDialog
        open={isAddingNew && !selectedType}
        onDismiss={resetForm}
        onSelectType={(type, defaultName) => {
          setSelectedType(type)
          setIntegrationName(defaultName)
        }}
      />

      <DeleteIntegrationDialog
        integration={integrationToDelete}
        onOpenChange={(open) => !open && setIntegrationToDelete(null)}
        onCancel={() => setIntegrationToDelete(null)}
        onConfirmDelete={() => {
          if (integrationToDelete) {
            deleteMutation.mutate(integrationToDelete.id, {
              onSuccess: () => setIntegrationToDelete(null),
            })
          }
        }}
        isPending={deleteMutation.isPending}
      />
    </div>
  )
}
