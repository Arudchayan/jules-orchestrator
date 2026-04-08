"use client"

import { useQuery } from "@tanstack/react-query"
import { ExternalLink, GitBranch, Lock, RefreshCw, Search, Unlock } from "lucide-react"
import Link from "next/link"
import { useState, useMemo } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/empty-state"
import { getJulesClient, getSourceId, type Source } from "@/lib/jules-api"

export default function SourcesPage() {
  const client = getJulesClient()
  const [search, setSearch] = useState("")

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["sources"],
    queryFn: () => client?.listSources(100) || Promise.resolve({ sources: [] }),
    enabled: !!client,
  })

  const sources = useMemo(() => data?.sources || [], [data?.sources])

  type SearchableSource = Source & { _searchIndex: string }
  const searchableSources: SearchableSource[] = useMemo(() => {
    return sources.map((source) => ({
      ...source,
      _searchIndex: (`${source.githubRepo?.owner || ""}/${source.githubRepo?.repo || ""} ` + source.name).toLowerCase()
    }))
  }, [sources])

  const filteredSources = useMemo(() => {
    if (!search) return searchableSources
    const searchLower = search.toLowerCase()
    return searchableSources.filter((source) => source._searchIndex.includes(searchLower))
  }, [searchableSources, search])

  const errorMessage = error instanceof Error ? error.message : "Unknown error"
  const isApiKeyError =
    typeof errorMessage === "string" &&
    /Jules API Error: (401|403)|unauthorized|forbidden|api key/i.test(errorMessage)

  if (!client) {
    return (
      <div className="flex flex-col gap-6 p-0">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Sources</h1>
          <p className="text-sm md:text-base text-muted-foreground mt-1">Connected repositories</p>
        </div>
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground mb-4">Configure your API key to view sources</p>
            <Button asChild>
              <Link href="/settings">Go to Settings</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Sources</h1>
          <p className="text-sm md:text-base text-muted-foreground mt-1">
            Connected repositories ({sources.length})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <a
            href="https://jules.google.com/settings"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button>
              <ExternalLink className="mr-2 h-4 w-4" />
              Manage in Jules
            </Button>
          </a>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search repositories..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Error State */}
      {isError && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive">
          <div className="flex items-center gap-2 font-medium">
            <p>Unable to load sources</p>
          </div>
          <p className="mt-1 text-sm opacity-90">
            {isApiKeyError
              ? "Your API key was rejected. Update it in settings."
              : errorMessage || "Something went wrong. Please try again."}
          </p>
          <div className="mt-2 flex gap-2">
            {isApiKeyError && (
              <Button asChild variant="outline" size="sm">
                <Link href="/settings">Update API Key</Link>
              </Button>
            )}
            <Button size="sm" onClick={() => refetch()}>Retry</Button>
          </div>
        </div>
      )}

      {/* Loading State */}
      {isLoading ? (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
          aria-label="Loading sources"
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="space-y-3 p-4">
                <Skeleton className="h-5 w-[min(100%,14rem)]" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-[66%]" />
                <div className="flex gap-2 pt-2">
                  <Skeleton className="h-8 w-20 rounded-md" />
                  <Skeleton className="h-8 w-20 rounded-md" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredSources.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSources.map((source: SearchableSource) => (
            <SourceCard key={source.name} source={source} />
          ))}
        </div>
      ) : sources.length > 0 ? (
        <EmptyState
          icon={Search}
          title="No matches found"
          description="No repositories match your search"
        />
      ) : (
        <EmptyState
          icon={GitBranch}
          title="No repositories connected"
          description="Connect your GitHub repositories in Jules to start creating sessions."
          action={
            <a
              href="https://jules.google.com/settings"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button>
                <ExternalLink className="mr-2 h-4 w-4" />
                Connect Repository
              </Button>
            </a>
          }
        />
      )}
    </div>
  )
}

function SourceCard({ source }: { source: Source }) {
  const sourceId = getSourceId(source)
  const isPrivate = source.githubRepo?.isPrivate
  const defaultBranch = source.githubRepo?.defaultBranch?.displayName
  const branchCount = source.githubRepo?.branches?.length ?? 0

  return (
    <Link href={`/sources/${sourceId}`}>
      <Card className="h-full transition-all hover:border-primary/50 hover:shadow-md cursor-pointer">
        <CardContent className="p-3 md:p-5">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <GitBranch className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <h3 className="font-medium truncate group-hover:text-primary transition-colors">
                  {source.githubRepo?.repo || source.name}
                </h3>
                <p className="text-sm text-muted-foreground truncate">
                  {source.githubRepo?.owner || "Unknown owner"}
                </p>
              </div>
            </div>
            {isPrivate ? (
              <Lock className="h-4 w-4 text-accent flex-shrink-0" />
            ) : (
              <Unlock className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={isPrivate ? "secondary" : "outline"}>
              {isPrivate ? "Private" : "Public"}
            </Badge>
            {defaultBranch && (
              <Badge variant="outline">{defaultBranch}</Badge>
            )}
            {branchCount > 0 && (
              <span className="text-xs text-muted-foreground">
                {branchCount} branches
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
