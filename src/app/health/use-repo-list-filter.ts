import { useMemo } from "react"

import type { RepoSummary, SearchableRepo } from "./health-types"

export function useFilteredHealthRepos(
  repos: RepoSummary[] | undefined,
  searchQuery: string
): SearchableRepo[] {
  return useMemo(() => {
    const searchableRepos: SearchableRepo[] = (repos || []).map((repo) => ({
      ...repo,
      _searchIndex: (
        repo.owner +
        " " +
        repo.name +
        " " +
        repo.owner +
        "/" +
        repo.name
      ).toLowerCase(),
    }))
    const query = searchQuery.toLowerCase()
    return searchableRepos.filter((repo) => repo._searchIndex.includes(query))
  }, [repos, searchQuery])
}
