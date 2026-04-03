import { Spinner } from "@/components/ui/spinner"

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
      <div className="flex justify-center p-12">
        <Spinner />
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
