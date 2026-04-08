"use client"

import { Layers } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"

interface SourceSelectionProps {
  sourceFilter: string
  setSourceFilter: (value: string) => void
  sourcesLoading: boolean
  sourcesFetching: boolean
  sources: any[]
  selectedSource: string
  setSelectedSource: (value: string) => void
  setBranch: (value: string) => void
  setBranchMode: (value: "existing" | "new") => void
  setNewBranchName: (value: string) => void
  setShowErrors: (value: boolean) => void
  showErrors: boolean
  validationErrors: Record<string, string>
  hasNextPage: boolean | undefined
  isFetchingNextPage: boolean
  fetchNextPage: () => void
}

export function SourceSelection({
  sourceFilter,
  setSourceFilter,
  sourcesLoading,
  sourcesFetching,
  sources,
  selectedSource,
  setSelectedSource,
  setBranch,
  setBranchMode,
  setNewBranchName,
  setShowErrors,
  showErrors,
  validationErrors,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: SourceSelectionProps) {
  const sourceFilterInputId = "session-source-filter"
  const sourceErrorId = "session-source-error"
  const sourceFilterCountId = "session-source-filter-count"

  return (
    <div className="space-y-2">
      <label htmlFor={sourceFilterInputId} className="text-sm font-medium">
        Repository <span className="text-destructive">*</span>
      </label>
      <Input
        id={sourceFilterInputId}
        placeholder="Search repositories..."
        value={sourceFilter}
        onChange={(e) => setSourceFilter(e.target.value)}
        aria-describedby={showErrors && validationErrors.source ? `${sourceFilterCountId} ${sourceErrorId}` : sourceFilterCountId}
        className={showErrors && validationErrors.source ? "border-destructive" : ""}
      />
      <p id={sourceFilterCountId} className="text-xs text-muted-foreground text-right">
        {sourceFilter.length} characters
      </p>
      {sourcesLoading ? (
        <div className="space-y-2" aria-busy="true" aria-label={sourcesFetching ? "Searching repositories" : "Loading repositories"}>
          <p className="text-xs text-muted-foreground">
            {sourcesFetching ? "Searching repositories…" : "Loading repositories…"}
          </p>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : sources.length > 0 ? (
        <div className="grid max-h-[200px] grid-cols-1 gap-2 overflow-y-auto">
          {sources.map((source) => (
            <button
              key={source.name}
              type="button"
              onClick={() => {
                setSelectedSource(source.name)
                setBranch(source.githubRepo?.defaultBranch?.displayName || "main")
                setBranchMode("existing")
                setNewBranchName("")
                setShowErrors(true)
              }}
              title={`Source: ${source.id || source.name}`}
              className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-all ${
                selectedSource === source.name
                  ? "border-primary bg-primary/10"
                  : "hover:bg-accent/50"
              }`}
            >
              <Layers className="h-5 w-5 text-muted-foreground" />
              <div className="flex-1 truncate">
                <div className="font-medium">{source.name}</div>
                {source.githubRepo?.owner && (
                  <div className="text-xs text-muted-foreground">
                    {source.githubRepo.owner}
                  </div>
                )}
              </div>
            </button>
          ))}
          {(hasNextPage || isFetchingNextPage) && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 w-full text-muted-foreground"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
            >
              {isFetchingNextPage
                ? "Loading more..."
                : "Load more repositories"}
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3 rounded-lg border border-dashed bg-muted/20 p-4">
          <div>
            <p className="text-sm font-medium">
              {sourceFilter
                ? "No repositories match your search."
                : "No repositories connected yet."}
            </p>
            <p className="text-sm text-muted-foreground">
              {sourceFilter
                ? "Try a different search term or clear the filter."
                : "Connect a repo in Jules settings to start a session."}
            </p>
          </div>
          {sourceFilter ? (
            <Button variant="outline" size="sm" onClick={() => setSourceFilter("")}>
              Clear search
            </Button>
          ) : (
            <Button variant="outline" size="sm" asChild>
              <Link href="/settings">Go to Settings</Link>
            </Button>
          )}
        </div>
      )}
      {showErrors && validationErrors.source && (
        <p id={sourceErrorId} className="text-xs text-destructive">{validationErrors.source}</p>
      )}
    </div>
  )
}
