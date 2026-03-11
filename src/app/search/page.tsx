"use client"

import { useQuery } from "@tanstack/react-query"
import { BookOpen, Bot, Plug, Search, SlidersHorizontal } from "lucide-react"
import Link from "next/link"
import { useMemo, useState, type ElementType } from "react"

import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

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
] as const

type FilterKey = (typeof FILTERS)[number]["key"]

type SearchResult = {
  id: string
  type: "session" | "workflow" | "integration"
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
}

const TYPE_ICONS: Record<SearchResult["type"], ElementType> = {
  session: Bot,
  workflow: BookOpen,
  integration: Plug,
}

const TYPE_KEYS: Record<FilterKey, SearchResult["type"]> = {
  sessions: "session",
  workflows: "workflow",
  integrations: "integration",
}

function getResultUrl(type: SearchResult["type"], id: string): string {
  switch (type) {
    case "session":
      return `/sessions/${id}`
    case "workflow":
      return `/workflows/${id}`
    case "integration":
      return `/integrations`
    default:
      return "#"
  }
}

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
})

export default function SearchPage() {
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

  const results = data?.results ?? []
  const counts = data?.meta.counts ?? {}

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
      <PageHeader
        title="Search"
        description="Find sessions, workflows, and integrations across your workspace."
      />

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
        <div className="flex justify-center py-12">
          <Spinner className="h-8 w-8" />
        </div>
      ) : isError ? (
        <EmptyState
          icon={Search}
          title="Search is unavailable"
          description="We couldn't load results right now. Please refresh and try again."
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
                        <span>Updated {dateFormatter.format(new Date(result.updatedAt))}</span>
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
          description="Try a different keyword or broaden your filters to see more results."
        />
      )}
    </div>
  )
}
