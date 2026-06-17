"use client"

import { Github } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import type { Source } from "@/lib/jules-api"

interface SourceSelectionProps {
  sourceFilter: string
  setSourceFilter: (value: string) => void
  sourcesLoading: boolean
  sourcesFetching: boolean
  sources: Source[]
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

function getRepoDisplayName(source: Source): string {
  if (source.githubRepo?.repo) return source.githubRepo.repo
  const parts = (source.name as string).split("/").filter(Boolean)
  return parts[parts.length - 1] ?? source.name
}

function SourceListItem({
  source,
  isSelected,
  onSelect,
}: {
  source: Source
  isSelected: boolean
  onSelect: () => void
}) {
  const repoName = getRepoDisplayName(source)
  const owner = source.githubRepo?.owner

  return (
    <button
      type="button"
      onClick={onSelect}
      title={source.name}
      className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-all ${
        isSelected
          ? "border-primary bg-primary/10 ring-1 ring-primary/30"
          : "border-border hover:border-muted-foreground/40 hover:bg-accent/40"
      }`}
    >
      <Github className={`h-4 w-4 shrink-0 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
      <div className="min-w-0 flex-1">
        <span className={`block truncate text-sm font-medium leading-tight ${isSelected ? "text-primary" : ""}`}>
          {repoName}
        </span>
        {owner && (
          <span className="block truncate text-xs text-muted-foreground leading-snug">
            {owner}
          </span>
        )}
      </div>
      {isSelected && (
        <span className="ml-auto shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
          selected
        </span>
      )}
    </button>
  )
}

function SourceLoadingSkeleton({ sourcesFetching }: { sourcesFetching: boolean }) {
  return (
    <div className="space-y-2 pt-1" aria-busy="true" aria-label={sourcesFetching ? "Searching repositories" : "Loading repositories"}>
      <p className="text-xs text-muted-foreground">
        {sourcesFetching ? "Searching repositories\u2026" : "Loading repositories\u2026"}
      </p>
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-14 w-full rounded-lg" />
      ))}
    </div>
  )
}

function SourceEmptyState({
  sourceFilter,
  setSourceFilter,
}: {
  sourceFilter: string
  setSourceFilter: (value: string) => void
}) {
  return (
    <div className="space-y-3 rounded-lg border border-dashed bg-muted/20 p-4">
      <div>
        <p className="text-sm font-medium">
          {sourceFilter ? "No repositories match your search." : "No repositories connected yet."}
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
  )
}

function SourceList({
  sources,
  selectedSource,
  onSelectSource,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: {
  sources: Source[]
  selectedSource: string
  onSelectSource: (sourceName: string, defaultBranch: string) => void
  hasNextPage: boolean | undefined
  isFetchingNextPage: boolean
  fetchNextPage: () => void
}) {
  return (
    <div className="grid max-h-[min(40dvh,320px)] grid-cols-1 gap-1.5 overflow-y-auto pt-1 md:max-h-[min(50dvh,420px)]">
      {sources.map((source) => (
        <SourceListItem
          key={source.name}
          source={source}
          isSelected={selectedSource === source.name}
          onSelect={() =>
            onSelectSource(source.name, source.githubRepo?.defaultBranch?.displayName || "main")
          }
        />
      ))}
      {(hasNextPage || isFetchingNextPage) && (
        <Button
          variant="ghost"
          size="sm"
          className="mt-1 w-full text-muted-foreground"
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
        >
          {isFetchingNextPage ? "Loading more..." : "Load more repositories"}
        </Button>
      )}
    </div>
  )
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
  const sourceFilterCountId = "session-source-filter-count"
  const sourceErrorId = "session-source-error"

  const handleSelectSource = (sourceName: string, defaultBranch: string) => {
    setSelectedSource(sourceName)
    setBranch(defaultBranch)
    setBranchMode("existing")
    setNewBranchName("")
    setShowErrors(true)
  }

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
        <SourceLoadingSkeleton sourcesFetching={sourcesFetching} />
      ) : sources.length > 0 ? (
        <SourceList
          sources={sources}
          selectedSource={selectedSource}
          onSelectSource={handleSelectSource}
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          fetchNextPage={fetchNextPage}
        />
      ) : (
        <SourceEmptyState sourceFilter={sourceFilter} setSourceFilter={setSourceFilter} />
      )}
      {showErrors && validationErrors.source && (
        <p id={sourceErrorId} role="alert" aria-live="assertive" className="text-xs text-destructive">{validationErrors.source}</p>
      )}
    </div>
  )
}
