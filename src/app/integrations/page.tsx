"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Bell,
  Bug,
  Check,
  GitBranch,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Shield,
  Trash2,
  Users,
  X,
} from "lucide-react"
import { useMemo, useState } from "react"
import { toast } from "sonner"
import {
  SiDatadog,
  SiDiscord,
  SiGithubactions,
  SiJira,
  SiLinear,
  SiRailway,
  SiRender,
  SiSlack,
  SiSentry,
  SiSnyk,
  SiVercel,
} from "react-icons/si"

import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

const SECRET_SCOPES = [
  {
    value: "webhook_verification",
    label: "Webhook verification",
    description: "Validate incoming webhooks using signing secrets.",
  },
  {
    value: "api_access",
    label: "API access",
    description: "Call third-party APIs for data and actions.",
  },
  {
    value: "notifications",
    label: "Notifications",
    description: "Send alerts and summaries to external channels.",
  },
]

// Icon mapping for integrations (using actual brand icons for proper recognition)
const INTEGRATION_ICONS: Record<string, React.ElementType> = {
  vercel: SiVercel,
  github_actions: SiGithubactions,
  slack: SiSlack,
  discord: SiDiscord,
  sentry: SiSentry,
  railway: SiRailway,
  render: SiRender,
  linear: SiLinear,
  jira: SiJira,
  teams: Users, // Using lucide fallback (no dedicated Teams icon in simple-icons)
  snyk: SiSnyk,
  datadog: SiDatadog,
}

interface Integration {
  id: string
  type: string
  name: string
  config: Record<string, unknown>
  isActive: boolean
  lastSyncAt: string | null
  createdAt: string
  _count: { events: number }
}

type FormValue = string | string[]

const INTEGRATION_TYPES = [
  {
    type: "vercel",
    name: "Vercel",
    description: "Monitor deployments and auto-fix build failures",
    category: "deployment",
    fields: [
      { key: "token", label: "API Token", type: "password", required: true },   
      { key: "webhookSecret", label: "Webhook Secret", type: "password" },      
      { key: "projectFilter", label: "Project Filter (optional)", type: "text" },
    ],
  },
  {
    type: "github_actions",
    name: "GitHub Actions",
    description: "Monitor CI runs and auto-fix test failures",
    category: "ci",
    fields: [
      { key: "token", label: "Personal Access Token", type: "password", required: true },
      { key: "webhookSecret", label: "Webhook Secret", type: "password" },      
    ],
  },
  {
    type: "slack",
    name: "Slack",
    description: "Receive notifications and interact with Jules",
    category: "notification",
    fields: [
      { key: "botToken", label: "Bot Token", type: "password", required: true },
      { key: "defaultChannel", label: "Default Channel", type: "text", required: true },
      { key: "signingSecret", label: "Signing Secret", type: "password" },      
    ],
  },
  {
    type: "discord",
    name: "Discord",
    description: "Receive notifications in Discord channels",
    category: "notification",
    fields: [
      { key: "webhookUrl", label: "Webhook URL", type: "password", required: true },
    ],
  },
  {
    type: "sentry",
    name: "Sentry",
    description: "Auto-fix production errors detected by Sentry",
    category: "monitoring",
    fields: [
      { key: "authToken", label: "Auth Token", type: "password", required: true },
      { key: "organization", label: "Organization Slug", type: "text", required: true },
      { key: "webhookSecret", label: "Webhook Secret", type: "password" },      
    ],
  },
  {
    type: "railway",
    name: "Railway",
    description: "Monitor Railway deployments",
    category: "deployment",
    fields: [
      { key: "token", label: "API Token", type: "password", required: true },   
    ],
  },
  {
    type: "render",
    name: "Render",
    description: "Monitor Render deployments",
    category: "deployment",
    fields: [
      { key: "apiKey", label: "API Key", type: "password", required: true },    
    ],
  },
  {
    type: "linear",
    name: "Linear",
    description: "Create sessions from Linear issues",
    category: "issue",
    fields: [
      { key: "apiKey", label: "API Key", type: "password", required: true },    
      { key: "webhookSecret", label: "Webhook Secret", type: "password" },      
    ],
  },
  {
    type: "jira",
    name: "Jira",
    description: "Create sessions from Jira issues",
    category: "issue",
    fields: [
      { key: "email", label: "Email", type: "text", required: true },
      { key: "apiToken", label: "API Token", type: "password", required: true },
      { key: "domain", label: "Jira Domain (e.g., company.atlassian.net)", type: "text", required: true },
    ],
  },
  {
    type: "teams",
    name: "Microsoft Teams",
    description: "Send notifications to Teams channels",
    category: "notification",
    fields: [
      { key: "webhookUrl", label: "Incoming Webhook URL", type: "password", required: true },
    ],
  },
  {
    type: "snyk",
    name: "Snyk",
    description: "Auto-fix security vulnerabilities",
    category: "security",
    fields: [
      { key: "token", label: "API Token", type: "password", required: true },   
      { key: "organizationId", label: "Organization ID", type: "text", required: true },
    ],
  },
  {
    type: "datadog",
    name: "Datadog",
    description: "Monitor application performance",
    category: "monitoring",
    fields: [
      { key: "apiKey", label: "API Key", type: "password", required: true },    
      { key: "appKey", label: "Application Key", type: "password", required: true },
    ],
  },
]

// Helper function to get icon for integration type
function getIntegrationIcon(type: string): React.ElementType {
  return INTEGRATION_ICONS[type] || Plug
}

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  deployment: GitBranch,
  ci: RefreshCw,
  notification: Bell,
  monitoring: Bug,
  issue: Settings2,
  security: Shield,
}

/*
const CATEGORY_COLORS: Record<string, string> = {
  deployment: "from-blue-500 to-cyan-600",
  ci: "from-purple-500 to-pink-600",
  notification: "from-amber-500 to-orange-600",
  monitoring: "from-red-500 to-rose-600",
  issue: "from-green-500 to-emerald-600",
  security: "from-indigo-500 to-violet-600",
}
*/

// Optimization: Shared formatters to prevent parsing locale on render
const dateFormatter = new Intl.DateTimeFormat()

async function getApiErrorMessage(response: Response, fallback: string) {       
  try {
    const payload = (await response.json()) as { error?: string; message?: string }
    return payload.error || payload.message || fallback
  } catch {
    return fallback
  }
}

const WEBHOOK_PATHS: Record<string, string> = {
  vercel: "vercel",
  github_actions: "github",
}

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

  const { data, isLoading, isError, error, refetch } = useQuery<{ integrations: Integration[] }>({
    queryKey: ["integrations"],
    queryFn: async () => {
      const response = await fetch("/api/integrations")
      if (!response.ok) throw new Error(await getApiErrorMessage(response, "Failed to fetch integrations"))
      return response.json()
    },
  })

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
          integrations: [...old.integrations, optimisticIntegration]
        }
      })

      return { previous }
    },
    onError: (error, _variables, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(["integrations"], context.previous)
      } else {
        queryClient.invalidateQueries({ queryKey: ["integrations"] })
      }
      toast.error(error instanceof Error ? error.message : "Failed to create integration")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
      resetForm()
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
    onError: (error, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["integrations"], context.previous)
      }
      toast.error(error instanceof Error ? error.message : "Failed to delete integration")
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
          integrations: old.integrations.map(i =>
            i.id === id ? { ...i, isActive } : i
          )
        }
      })

      return { previous }
    },
    onError: (error, _variables, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(["integrations"], context.previous)
      } else {
        queryClient.invalidateQueries({ queryKey: ["integrations"] })
      }
      toast.error(error instanceof Error ? error.message : "Failed to update integration")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
    },
    onSuccess: () => {
      toast.success("Integration updated")
    },
  })

  const resetForm = () => {
    setIsAddingNew(false)
    setSelectedType(null)
    setFormData({})
    setIntegrationName("")
    setRevealedFields({})
    setSecretScopes([])
    setRotationReminderDays("90")
  }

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

  const selectedTypeInfo = INTEGRATION_TYPES.find((t) => t.type === selectedType)
  const selectedWebhookPath = selectedTypeInfo ? WEBHOOK_PATHS[selectedTypeInfo.type] : undefined

  const integrations = useMemo(() => data?.integrations ?? [], [data?.integrations])

  // Innovator Feature: Search functionality
  // WHY: The Integrations page can become cluttered as users connect multiple services
  // and as the list of available integrations grows. Adding a client-side search allows
  // users to quickly find specific integrations (both active and available) without manual scrolling.
  const searchableIntegrations = useMemo(() => {
    return integrations.map((integration) => {
      const typeInfo = INTEGRATION_TYPES.find((t) => t.type === integration.type)
      const typeName = typeInfo?.name || integration.type
      return {
        ...integration,
        _searchIndex: (integration.name + " " + typeName).toLowerCase(),        
      }
    })
  }, [integrations])

  const filteredIntegrations = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableIntegrations.filter((integration) =>
      integration._searchIndex.includes(query)
    )
  }, [searchableIntegrations, searchQuery])

  const searchableIntegrationTypes = useMemo(() => {
    return INTEGRATION_TYPES.map((type) => ({
      ...type,
      _searchIndex: (type.name + " " + type.description + " " + type.category.replace(/_/g, " ")).toLowerCase(),
    }))
  }, [])

  const filteredIntegrationTypes = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableIntegrationTypes.filter((type) =>
      type._searchIndex.includes(query)
    )
  }, [searchableIntegrationTypes, searchQuery])

  const groupedByCategory = filteredIntegrationTypes.reduce(
    (acc, type) => {
      if (!acc[type.category]) acc[type.category] = []
      acc[type.category].push(type)
      return acc
    },
    {} as Record<string, typeof INTEGRATION_TYPES>
  )

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Integrations"
        description="Connect external services and keep automation channels healthy."
      >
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

      {isLoading && (
        <Card>
          <CardContent className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
            <Spinner className="h-4 w-4" aria-hidden />
            <span>Loading workspace integrations...</span>
          </CardContent>
        </Card>
      )}

      {isError && (
        <Card className="border-destructive/50 bg-destructive/10" role="alert" aria-live="polite">
          <CardContent className="space-y-3 p-4">
            <p className="text-sm font-medium text-destructive">Failed to load integrations</p>
            <p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : "Unknown error"}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>      
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Active Integrations */}
      {integrations.length > 0 && filteredIntegrations.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Active Integrations</h2>        
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredIntegrations.map((integration) => {
              const typeInfo = INTEGRATION_TYPES.find((t) => t.type === integration.type)
              // const category = typeInfo?.category || "other"

              const lastSyncLabel = integration.lastSyncAt
                ? dateFormatter.format(Date.parse(integration.lastSyncAt))      
                : "Never"

              return (
                <Card key={integration.id} className="group">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        {(() => {
                          const IconComponent = getIntegrationIcon(integration.type)
                          return (
                            <div
                              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br"
                            >
                              <IconComponent className="h-5 w-5 text-foreground" />
                            </div>
                          )
                        })()}
                        <div>
                          <h3 className="font-medium">{integration.name}</h3>   
                          <p className="text-xs text-muted-foreground">{typeInfo?.name || integration.type}</p>
                        </div>
                      </div>
                      <Badge variant={integration.isActive ? "default" : "secondary"}>
                        {integration.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>

                    <div className="rounded-xl border bg-muted/40 p-3">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1">
                          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Status</p>
                          <div className="flex items-center gap-2 text-sm font-medium">
                            <span
                              className={`h-2 w-2 rounded-full ${integration.isActive ? "bg-emerald-500" : "bg-zinc-500"}`}
                            />
                            {integration.isActive ? "Online" : "Paused"}        
                          </div>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Events</p>
                          <p className="text-sm font-medium">{integration._count.events} total</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Last Sync</p>
                          <p className="text-sm font-medium">{lastSyncLabel}</p>
                        </div>
                      </div>
                    </div>

                    {(Array.isArray(integration.config.secretScopes) ||
                      typeof integration.config.rotationReminderDays === "number") && (
                      <div className="mt-3 space-y-2 text-xs text-muted-foreground">
                        {Array.isArray(integration.config.secretScopes) && integration.config.secretScopes.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {integration.config.secretScopes.map((scope) => (   
                              <Badge key={scope} variant="secondary" className="text-[10px]">
                                {scope.replace(/_/g, " ")}
                              </Badge>
                            ))}
                          </div>
                        )}
                        {typeof integration.config.rotationReminderDays === "number" && (
                          <div>Rotate secrets every {integration.config.rotationReminderDays} days</div>
                        )}
                      </div>
                    )}

                    <div className="mt-4 flex gap-2 pt-4 border-t">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        aria-pressed={integration.isActive}
                        aria-label={
                          integration.isActive
                            ? "Integration is enabled. Click to disable"        
                            : "Integration is disabled. Click to enable"        
                        }
                        onClick={() => toggleMutation.mutate({ id: integration.id, isActive: !integration.isActive })}
                      >
                        {integration.isActive ? <X className="mr-2 h-3 w-3" /> : <Check className="mr-2 h-3 w-3" />}
                        {integration.isActive ? "Enabled" : "Disabled"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"     
                        aria-label="Delete integration"
                        onClick={() => setIntegrationToDelete(integration)}     
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* Available Integrations */}
      {Object.keys(groupedByCategory).length > 0 && (
        <div className="space-y-6">
          <h2 className="text-xl font-semibold">Available Integrations</h2>     

          {Object.entries(groupedByCategory).map(([category, types]) => {       
          const Icon = CATEGORY_ICONS[category] || Plug
          return (
            <div key={category} className="space-y-3">
              <div className="flex items-center gap-2 text-muted-foreground">   
                <Icon className="h-4 w-4" />
                <span className="text-sm font-medium uppercase tracking-wider"> 
                  {category.replace(/_/g, " ")}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {types.map((type) => {
                  const isConnected = integrations.some((i) => i.type === type.type)
                  return (
                    <button
                      key={type.type}
                      type="button"
                      disabled={isConnected}
                      className={`w-full rounded-xl border bg-card text-left transition-all hover:border-primary/50 ${isConnected ? "opacity-50" : ""}`}
                      onClick={() => {
                        if (!isConnected) {
                          setSelectedType(type.type)
                          setIntegrationName(type.name)
                          setIsAddingNew(true)
                        }
                      }}
                    >
                      <CardContent className="p-5">
                        <div className="flex items-start gap-3">
                          {(() => {
                            const IconComponent = getIntegrationIcon(type.type) 
                            return (
                              <div
                                className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br"
                              >
                                <IconComponent className="h-6 w-6 text-foreground" />
                              </div>
                            )
                          })()}
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-medium">{type.name}</h3>      
                              {isConnected && (
                                <Badge variant="secondary" className="text-[10px]">
                                  Connected
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">{type.description}</p>
                          </div>
                        </div>
                      </CardContent>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
        </div>
      )}

      {/* No Results Empty State */}
      {searchQuery && filteredIntegrations.length === 0 && Object.keys(groupedByCategory).length === 0 && (
        <div className="flex flex-col items-center justify-center p-12 text-center rounded-xl border border-dashed">
          <div className="bg-muted p-4 rounded-full mb-4">
            <Search className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-medium">No results found</h3>
          <p className="text-muted-foreground max-w-sm mt-2 mb-6">
            We couldn&apos;t find any integrations matching &quot;{searchQuery}&quot;.
          </p>
          <Button variant="outline" onClick={() => setSearchQuery("")}>
            Clear search
          </Button>
        </div>
      )}

      {/* Add Integration Dialog */}
      <Dialog open={isAddingNew && !!selectedType} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Connect {selectedTypeInfo?.name || "Integration"}</DialogTitle>
                <DialogDescription>{selectedTypeInfo?.description}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
                <div className="space-y-2">
                    <Label htmlFor="integration-name">Name</Label>
                    <Input
                    id="integration-name"
                    placeholder="Integration name..."
                    value={integrationName}
                    onChange={(e) => setIntegrationName(e.target.value)}        
                    />
                </div>

                {selectedTypeInfo?.fields.map((field) => (
                    <div key={field.key} className="space-y-2">
                    <Label htmlFor={`config-${field.key}`}>
                        {field.label}
                        {field.required && <span className="text-destructive ml-1">*</span>}
                    </Label>
                    {field.type === "password" ? (
                      <div className="flex gap-2">
                        <Input
                          id={`config-${field.key}`}
                          type={revealedFields[field.key] ? "text" : "password"}
                          placeholder={field.label}
                          value={(formData[field.key] as string) || ""}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            setRevealedFields((prev) => ({
                              ...prev,
                              [field.key]: !prev[field.key],
                            }))
                          }
                        >
                          {revealedFields[field.key] ? "Hide" : "Show"}
                        </Button>
                      </div>
                    ) : (
                      <Input
                        id={`config-${field.key}`}
                        type={field.type}
                        placeholder={field.label}
                        value={(formData[field.key] as string) || ""}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                      />
                    )}
                    {field.type === "password" && (
                      <p className="text-xs text-muted-foreground">
                        Stored securely. Only masked previews are shown after save.
                      </p>
                    )}
                    </div>
                ))}

                {selectedTypeInfo?.fields.some((field) => field.type === "password") && (
                  <div className="space-y-4 rounded-lg border bg-muted/40 p-4"> 
                    <div className="space-y-1">
                      <h4 className="text-sm font-medium">Secret scopes</h4>    
                      <p className="text-xs text-muted-foreground">
                        Limit how each integration can use stored secrets.      
                      </p>
                    </div>
                    <div className="space-y-3">
                      {SECRET_SCOPES.map((scope) => (
                        <div key={scope.value} className="flex items-start justify-between gap-4">
                          <div>
                            <p id={`secret-scope-label-${scope.value}`} className="text-sm font-medium">
                              {scope.label}
                            </p>
                            <p id={`secret-scope-desc-${scope.value}`} className="text-xs text-muted-foreground">
                              {scope.description}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant={secretScopes.includes(scope.value) ? "default" : "outline"}
                            aria-pressed={secretScopes.includes(scope.value)}   
                            aria-labelledby={`secret-scope-label-${scope.value}`}
                            aria-describedby={`secret-scope-desc-${scope.value}`}
                            aria-label={`${scope.label} . Toggle state`}
                            onClick={() => {
                              setSecretScopes((prev) =>
                                prev.includes(scope.value)
                                  ? prev.filter((item) => item !== scope.value) 
                                  : [...prev, scope.value]
                              )
                            }}
                          >
                            {secretScopes.includes(scope.value) ? "Enabled" : "Enable"}
                          </Button>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="rotation-reminder">Rotation reminder (days)</Label>
                      <Input
                        id="rotation-reminder"
                        type="number"
                        min="7"
                        max="365"
                        value={rotationReminderDays}
                        onChange={(e) => setRotationReminderDays(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground">
                        We&apos;ll remind you to rotate secrets on this cadence.
                      </p>
                    </div>
                  </div>
                )}

                {selectedTypeInfo?.type && selectedWebhookPath && (
                    <div className="p-3 rounded-lg bg-muted border">
                    <p className="text-xs text-muted-foreground">
                        <strong>Webhook URL:</strong>
                    </p>
                    <code className="text-xs text-primary">
                        {"${typeof window !== \"undefined\" ? window.location.origin : \"\"}/api/integrations/webhook"}
                    </code>
                    </div>
                )}
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={resetForm}>
                    Cancel
                </Button>
                <Button
                    onClick={handleCreate}
                    disabled={
                        !integrationName ||
                        createMutation.isPending ||
                        selectedTypeInfo?.fields.some((f) => {
                          if (!f.required) return false
                          const value = formData[f.key]
                          return typeof value === "string" ? !value.trim() : !value || value.length === 0
                        })
                    }
                >
                    {createMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : <Plug className="mr-2 h-4 w-4" />}
                    Connect
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Type Selection Dialog */}
      <Dialog open={isAddingNew && !selectedType} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-w-2xl">
            <DialogHeader>
                <DialogTitle>Select Integration</DialogTitle>
                <DialogDescription>Choose a service to connect.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto p-1">
            {INTEGRATION_TYPES.map((type) => (
                <button
                key={type.type}
                onClick={() => {
                    setSelectedType(type.type)
                    setIntegrationName(type.name)
                }}
                className="flex items-center gap-3 p-3 rounded-xl border hover:bg-muted/50 transition-all text-left"
                >
                {(() => {
                    const IconComponent = getIntegrationIcon(type.type)
                    return <IconComponent className="h-6 w-6 text-muted-foreground" />
                })()}
                <div>
                    <p className="font-medium">{type.name}</p>
                    <p className="text-xs text-muted-foreground">{type.category}</p>
                </div>
                </button>
            ))}
            </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!integrationToDelete} onOpenChange={(open) => !open && setIntegrationToDelete(null)}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Delete Integration</DialogTitle>
                <DialogDescription>
                    Are you sure you want to delete <strong>{integrationToDelete?.name}</strong>?
                    This action cannot be undone.
                </DialogDescription>
            </DialogHeader>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIntegrationToDelete(null)}>
                    Cancel
                </Button>
                <Button
                    variant="destructive"
                    onClick={() => {
                        if (integrationToDelete) {
                        deleteMutation.mutate(integrationToDelete.id, {
                            onSuccess: () => setIntegrationToDelete(null),      
                        })
                        }
                    }}
                    disabled={deleteMutation.isPending}
                >
                    {deleteMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : "Delete"}
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}


