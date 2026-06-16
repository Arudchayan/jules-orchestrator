"use client"

import { Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"

type FilterOption = { value: string, label: string }

type SessionsOverviewToolbarProps = {
  visibleCount: number
  activeSessionsCount: number
  awaitingReviewCount: number
  failedSessionsCount: number
  /** True while the shared Jules catalog query has no data yet (avoid showing zeros as totals). */
  isCatalogLoading?: boolean
  search: string
  onSearchChange: (value: string) => void
  filter: string
  onFilterChange: (value: string) => void
  filterOptions: FilterOption[]
  groupByRepo: boolean
  onGroupByRepoToggle: () => void
  isMobile: boolean
}

function StatCard({
  label,
  value,
  isLoading,
}: {
  label: string
  value: number
  isLoading: boolean
}) {
  return (
    <div className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-token-sm">
      <p className="ui-label-caps tracking-[0.16em] text-muted-foreground">{label}</p>
      <div className="mt-2">
        {isLoading ? (
          <Skeleton className="h-9 w-16 rounded-lg" aria-hidden />
        ) : (
          <p className="text-2xl font-semibold tracking-tight text-foreground">{value}</p>
        )}
      </div>
    </div>
  )
}

function FilterButtonBar({
  filterOptions,
  currentFilter,
  onFilterChange,
  groupByRepo,
  onGroupByRepoToggle,
  isMobile,
}: {
  filterOptions: FilterOption[]
  currentFilter: string
  onFilterChange: (value: string) => void
  groupByRepo: boolean
  onGroupByRepoToggle: () => void
  isMobile: boolean
}) {
  return (
    <div
      className="relative min-w-0 max-w-full md:max-w-none"
      data-tour="sessions-filters"
    >
      <div className="scrollbar-hide flex min-w-0 flex-nowrap gap-2 overflow-x-auto pb-1 pt-0.5 after:pointer-events-none after:absolute after:right-0 after:top-0 after:z-[1] after:h-full after:w-10 after:bg-gradient-to-l after:from-background after:to-transparent md:after:hidden">
        {filterOptions.map((option) => (
          <Button
            key={option.value}
            variant={currentFilter === option.value ? "default" : "outline"}
            size="sm"
            onClick={() => onFilterChange(option.value)}
            aria-pressed={currentFilter === option.value}
            className="shrink-0 rounded-full px-4"
          >
            {option.label}
          </Button>
        ))}
        <Button
          variant={groupByRepo ? "default" : "outline"}
          size="sm"
          onClick={onGroupByRepoToggle}
          aria-pressed={groupByRepo}
          disabled={isMobile}
          className="shrink-0 rounded-full px-4"
        >
          {isMobile ? "Repo groups on desktop" : groupByRepo ? "Grouped by repo" : "Group by repo"}
        </Button>
      </div>
    </div>
  )
}

export function SessionsOverviewToolbar({
  visibleCount,
  activeSessionsCount,
  awaitingReviewCount,
  failedSessionsCount,
  isCatalogLoading = false,
  search,
  onSearchChange,
  filter,
  onFilterChange,
  filterOptions,
  groupByRepo,
  onGroupByRepoToggle,
  isMobile,
}: SessionsOverviewToolbarProps) {
  return (
    <section
      className="rounded-[1.75rem] border border-border/70 bg-card-gradient p-5 shadow-token-sm md:p-6"
      aria-busy={isCatalogLoading}
    >
      <div className="space-y-5">
        <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
          <p className="text-sm text-muted-foreground">
            Search, filter by status, or group by repo (desktop).
          </p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:max-w-2xl">
            <StatCard label="Visible" value={visibleCount} isLoading={isCatalogLoading} />
            <StatCard label="Active" value={activeSessionsCount} isLoading={isCatalogLoading} />
            <StatCard label="Needs review" value={awaitingReviewCount} isLoading={isCatalogLoading} />
            <StatCard label="Failed" value={failedSessionsCount} isLoading={isCatalogLoading} />
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="relative" data-tour="sessions-search">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by title, prompt, or repository"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-11 rounded-2xl border-border/80 bg-background/85 pl-10 shadow-token-sm"
              aria-label="Search sessions"
            />
          </div>

          <FilterButtonBar
            filterOptions={filterOptions}
            currentFilter={filter}
            onFilterChange={onFilterChange}
            groupByRepo={groupByRepo}
            onGroupByRepoToggle={onGroupByRepoToggle}
            isMobile={isMobile}
          />
        </div>
      </div>
    </section>
  )
}
