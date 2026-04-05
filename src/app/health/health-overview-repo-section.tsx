import { Skeleton } from "@/components/ui/skeleton"

import { HealthOverviewEmpty } from "./health-overview-empty"
import { HealthRepoSearch } from "./health-repo-search"
import { HealthRepoTable } from "./health-repo-table"
import type { HealthOverviewResponse, SearchableRepo } from "./health-types"

export function HealthOverviewRepoSection({
  isLoading,
  overview,
  filteredRepos,
  searchQuery,
  onSearchChange,
  onSelectRepo,
}: {
  isLoading: boolean
  overview: HealthOverviewResponse | undefined
  filteredRepos: SearchableRepo[]
  searchQuery: string
  onSearchChange: (value: string) => void
  onSelectRepo: (owner: string, name: string) => void
}) {
  if (isLoading) {
    return (
      <div className="space-y-4 p-4 md:p-8" aria-busy="true" aria-label="Loading repositories">
        <Skeleton className="h-10 w-full max-w-md rounded-xl" />
        <div className="space-y-2 rounded-xl border p-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  if (!overview?.repos.length) {
    return <HealthOverviewEmpty />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <HealthRepoSearch value={searchQuery} onChange={onSearchChange} />
      </div>
      <HealthRepoTable
        filteredRepos={filteredRepos}
        searchQuery={searchQuery}
        onSelectRepo={onSelectRepo}
      />
    </div>
  )
}
