"use client"

import { useQuery } from "@tanstack/react-query"
import {
  BookOpen,
  Bot,
  Plug,
  Search,
  SlidersHorizontal,
  Layers,
  ClipboardList,
  Code,
  AlertCircle,
  Clock,
  AlertTriangle,
  Users,
} from "lucide-react"
import Link from "next/link"
import { useMemo, useState, type ElementType } from "react"

import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useAppStore } from "@/lib/store"

const FILTERS = [
  {
    key: "sessions",
    label: "Sessions",
    description: "Active and historical runs",
  },
  {
    key: "workflows",
    label: "Workflows",
    description: "Automations and templates",
  },
  {
    key: "integrations",
    label: "Integrations",
    description: "Connected tools and services",
  },
  {
    key: "templates",
    label: "Templates",
    description: "Reusable prompt templates",
  },
  {
    key: "runbooks",
    label: "Runbooks",
    description: "Response plans and procedures",
  },
  {
    key: "skills",
    label: "Skills",
    description: "Custom capabilities and functions",
  },
  {
    key: "models",
    label: "Models",
    description: "AI model configurations",
  },
  {
    key: "alerts",
    label: "Alert Rules",
    description: "Alert routing and escalations",
  },
  {
    key: "jobs",
    label: "Scheduled Jobs",
    description: "Automated scheduled tasks",
  },
  {
    key: "incidents",
    label: "Incidents",
    description: "Tracked issues and timelines",
  },
  {
    key: "agentGroups",
    label: "Agent Groups",
    description: "Configured groups for Agent-to-Agent communication",
  },
] as const

type FilterKey = (typeof FILTERS)[number]["key"]

type SearchResult = {
  id: string
  type: "session" | "workflow" | "integration" | "template" | "runbook" | "skill" | "model" | "alertRule" | "scheduledJob" | "incident" | "agentGroup"
  title: string
  summary: string
  status: string
  updatedAt: string
  owner?: string
  tags?: string[]
}

type SearchResponse = {
  results: SearchResult[]
  meta: {
    query: string
    types: string[]
    total: number
    counts: Record<string, number>
  }
}

const TYPE_LABELS: Record<SearchResult["type"], string> = {
  session: "Session",
  workflow: "Workflow",
  integration: "Integration",
  template: "Template",
  runbook: "Runbook",
  skill: "Skill",
  model: "Model",
  alertRule: "Alert Rule",
  scheduledJob: "Scheduled Job",
  incident: "Incident",
  agentGroup: "Agent Group",
}

const TYPE_ICONS: Record<SearchResult["type"], ElementType> = {
  session: Bot,
  workflow: BookOpen,
  integration: Plug,
  template: Layers,
  runbook: ClipboardList,
  skill: Code,
  model: Bot,
  alertRule: AlertCircle,
  scheduledJob: Clock,
  incident: AlertTriangle,
  agentGroup: Users,
}

const TYPE_KEYS: Record<FilterKey, SearchResult["type"]> = {
  sessions: "session",
  workflows: "workflow",
  integrations: "integration",
  templates: "template",
  runbooks: "runbook",
  skills: "skill",
  models: "model",
  alerts: "alertRule",
  jobs: "scheduledJob",
  incidents: "incident",
  agentGroups: "agentGroup",
}

function getResultUrl(type: SearchResult["type"], id: string): string {
  switch (type) {
    case "session":
      return `/sessions/${id}`
    case "workflow":
      return `/workflows/${id}`
    case "integration":
      return `/integrations`
    case "incident":
      return `/incidents`
    case "agentGroup":
      return `/agents`
    default:
      return "#"
  }
}

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
})

export default function SearchPage() {
  const { templates, runbooks, skills, models, alertRules, scheduledJobs, workflows, agentGroups } = useAppStore()

  const [query, setQuery] = useState("")
  const [activeFilters, setActiveFilters] = useState<FilterKey[]>([...FILTERS.map((filter) => filter.key)])

  const typesParam = useMemo(() => {
    if (activeFilters.length === FILTERS.length) {
      return ""
    }
    return activeFilters.join(",")
  }, [activeFilters])

  const queryString = useMemo(() => {
    const params = new URLSearchParams()
    if (query.trim()) {
      params.set("q", query.trim())
    }
    if (typesParam) {
      params.set("types", typesParam)
    }
    const serialized = params.toString()
    return serialized ? `?${serialized}` : ""
  }, [query, typesParam])

  const { data, isLoading, isFetching, isError } = useQuery<SearchResponse>({
    queryKey: ["search", query, activeFilters],
    queryFn: async () => {
      const response = await fetch(`/api/search${queryString}`)
      if (!response.ok) {
        throw new Error("Failed to fetch search results")
      }
      return response.json() as Promise<SearchResponse>
    },
  })

  // Capture "now" outside useMemo to avoid impure Date.now() during render
  const [nowMs] = useState(() => Date.now());
  const localResults = useMemo(() => {
    const results: (SearchResult & { _searchIndex: string, _updatedAtMs: number })[] = [];
    const nowIso = new Date(nowMs).toISOString();

    // Map Agent Groups
    agentGroups.forEach((group) => {
      results.push({
        id: group.id,
        type: "agentGroup",
        title: group.name,
        summary: group.description || "Agent Group",
        status: "active",
        owner: "System",
        tags: [group.framework, ...group.capabilities],
        updatedAt: group.updatedAt,
        _updatedAtMs: new Date(group.updatedAt).getTime(),
        _searchIndex: (group.name + " " + (group.description || "") + " " + group.framework + " " + group.capabilities.join(', ')).toLowerCase()
      });
    });

    // Map Templates
    templates.forEach((template) => {
      const summary = template.prompt.slice(0, 180);
      results.push({
        id: template.id,
        type: "template",
        title: template.name,
        summary: summary,
        status: "Available",
        updatedAt: nowIso, // Templates don't have updatedAt
        tags: [template.category || "Uncategorized"],
        _updatedAtMs: nowMs,
        _searchIndex: (template.name + " " + summary).toLowerCase(),
      });
    });

    // Map Runbooks
    runbooks.forEach((runbook) => {
      const summary = runbook.description || "No description provided";
      results.push({
        id: runbook.id,
        type: "runbook",
        title: runbook.name,
        summary: summary,
        status: "Active",
        updatedAt: runbook.updatedAt,
        tags: ["runbook"],
        _updatedAtMs: Date.parse(runbook.updatedAt),
        _searchIndex: (runbook.name + " " + summary).toLowerCase(),
      });
    });

    // Map Skills
    skills.forEach((skill) => {
      const summary = skill.description || "No description provided";
      results.push({
        id: skill.id,
        type: "skill",
        title: skill.name,
        summary: summary,
        status: skill.isEnabled ? "Enabled" : "Disabled",
        updatedAt: skill.updatedAt,
        tags: ["skill"],
        _updatedAtMs: Date.parse(skill.updatedAt),
        _searchIndex: (skill.name + " " + summary).toLowerCase(),
      });
    });

    // Map Models
    models.forEach((model) => {
      const summary = model.description || "No description provided";
      results.push({
        id: model.id,
        type: "model",
        title: model.name,
        summary: summary,
        status: model.isEnabled ? "Enabled" : "Disabled",
        updatedAt: nowIso, // Models don't have updatedAt
        tags: [model.provider],
        _updatedAtMs: nowMs,
        _searchIndex: (model.name + " " + summary + " " + model.provider).toLowerCase(),
      });
    });

    // Map Alert Rules
    alertRules.forEach((rule) => {
      const summary = rule.message || "No message provided";
      results.push({
        id: rule.id,
        type: "alertRule",
        title: rule.name,
        summary: summary,
        status: rule.enabled ? "Enabled" : "Disabled",
        updatedAt: rule.updatedAt,
        tags: rule.channels,
        _updatedAtMs: Date.parse(rule.updatedAt),
        _searchIndex: (rule.name + " " + summary).toLowerCase(),
      });
    });

    // Pre-compute map of workflows for Scheduled Jobs
    const workflowMap = new Map<string, string>(workflows.map((w) => [w.id, w.name]));

    // Map Scheduled Jobs
    scheduledJobs.forEach((job) => {
      const workflowName = workflowMap.get(job.workflowId) || "Unknown Workflow";
      results.push({
        id: job.id,
        type: "scheduledJob",
        title: workflowName,
        summary: `Cron: ${job.cron}`,
        status: job.enabled ? "Enabled" : "Disabled",
        updatedAt: job.lastRun || nowIso, // Use lastRun or current if undefined
        tags: ["scheduled"],
        _updatedAtMs: job.lastRun ? Date.parse(job.lastRun) : nowMs,
        _searchIndex: (workflowName + " " + job.cron).toLowerCase(),
      });
    });

    return results;
  }, [templates, runbooks, skills, models, alertRules, scheduledJobs, workflows, agentGroups, nowMs]);

  const filteredLocalResults = useMemo(() => {
    const queryLower = query.trim().toLowerCase();

    // First apply text search filter
    const textFiltered = queryLower
      ? localResults.filter((result) => result._searchIndex.includes(queryLower))
      : localResults;

    // Then apply active types filter
    const activeTypes = new Set(activeFilters.map(filterKey => TYPE_KEYS[filterKey]));

    return textFiltered.filter(result => activeTypes.has(result.type));
  }, [localResults, query, activeFilters]);

  const results = useMemo(() => {
    const apiResults = data?.results ?? [];
    const combined = [...apiResults, ...filteredLocalResults];
    // Sort by updatedAt descending
    return combined.sort((a, b) => {
      return b.updatedAt > a.updatedAt ? 1 : b.updatedAt < a.updatedAt ? -1 : 0;
    });
  }, [data?.results, filteredLocalResults]);

  const counts = useMemo(() => {
    const apiCounts = data?.meta.counts ?? {};

    // Calculate local counts BEFORE filtering by activeTypes, but AFTER text search
    const queryLower = query.trim().toLowerCase();
    const textFilteredLocal = queryLower
      ? localResults.filter((result) => result._searchIndex.includes(queryLower))
      : localResults;

    const localCounts = textFilteredLocal.reduce<Record<string, number>>((acc, result) => {
      acc[result.type] = (acc[result.type] || 0) + 1;
      return acc;
    }, {});

    // Merge counts
    const mergedCounts = { ...apiCounts };
    for (const [type, count] of Object.entries(localCounts)) {
      mergedCounts[type] = (mergedCounts[type] || 0) + count;
    }

    return mergedCounts;
  }, [data?.meta.counts, localResults, query]);


  const toggleFilter = (filter: FilterKey) => {
    setActiveFilters((current) => {
      if (current.includes(filter)) {
        if (current.length === 1) {
          return current
        }
        return current.filter((item) => item !== filter)
      }
      return [...current, filter]
    })
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader title="Search" />

      <Card>
        <CardContent className="p-4 md:p-6 space-y-5">
          <div className="relative max-w-2xl">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by keyword, status, or owner..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-10"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <SlidersHorizontal className="h-4 w-4" />
              Filters
            </div>
            <div className="flex flex-wrap gap-2">
              {FILTERS.map((filter) => {
                const isActive = activeFilters.includes(filter.key)
                const countKey = TYPE_KEYS[filter.key]
                const count = counts[countKey] ?? 0

                return (
                  <Button
                    key={filter.key}
                    type="button"
                    size="sm"
                    variant={isActive ? "secondary" : "outline"}
                    onClick={() => toggleFilter(filter.key)}
                    className="gap-2"
                  >
                    <span>{filter.label}</span>
                    <Badge variant={isActive ? "default" : "secondary"} className="h-5 px-2">
                      {count}
                    </Badge>
                  </Button>
                )
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              Showing {results.length} results for {activeFilters.length} categories.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <div>
          {query.trim() ? (
            <span>
              Results for <span className="font-medium text-foreground">“{query.trim()}”</span>
            </span>
          ) : (
            <span>Recent matches across your workspace</span>
          )}
        </div>
        {isFetching && !isLoading && (
          <div className="flex items-center gap-2">
            <Spinner className="h-4 w-4" />
            Updating
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-busy="true" aria-label="Loading search results">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="h-full">
              <CardContent className="space-y-4 p-3 md:p-5">
                <div className="flex gap-4">
                  <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-5 w-[min(100%,18rem)]" />
                    <Skeleton className="h-4 w-full" />
                    <div className="flex flex-wrap gap-2">
                      <Skeleton className="h-5 w-16 rounded-full" />
                      <Skeleton className="h-5 w-20 rounded-full" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={Search}
          title="Search is unavailable"
          description="Refresh and try again."
        />
      ) : results.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {results.map((result) => {
            const Icon = TYPE_ICONS[result.type]
            return (
              <Link key={result.id} href={getResultUrl(result.type, result.id)} className="block">
                <Card className="h-full transition-all hover:border-primary/40">
                  <CardContent className="p-3 md:p-5">
                  <div className="flex items-start gap-3 md:gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div className="space-y-2">
                      <div>
                        <h3 className="text-base font-semibold text-foreground">{result.title}</h3>
                        <p className="text-sm text-muted-foreground">{result.summary}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="outline">{TYPE_LABELS[result.type]}</Badge>
                        <Badge variant="secondary">{result.status}</Badge>
                        {result.owner && <span>Owner: {result.owner}</span>}
                        <span>Updated {dateFormatter.format(Date.parse(result.updatedAt))}</span>
                      </div>
                      {result.tags && result.tags.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {result.tags.map((tag) => (
                            <Badge key={tag} variant="outline">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={Search}
          title="No matches found"
          description="Adjust keywords or filters."
        />
      )}
    </div>
  )
}
