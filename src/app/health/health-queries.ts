import { useQuery } from "@tanstack/react-query"

import type { HealthOverviewResponse, RepoHealthDetail } from "./health-types"

export function useHealthOverviewQuery(enabled: boolean) {
  return useQuery<HealthOverviewResponse>({
    queryKey: ["health-overview"],
    queryFn: async () => {
      const res = await fetch("/api/health")
      if (!res.ok) throw new Error("Failed to fetch health overview")
      return res.json()
    },
    enabled,
    refetchIntervalInBackground: false,
  })
}

export function useRepoHealthDetailQuery(owner: string, repo: string) {
  return useQuery<RepoHealthDetail>({
    queryKey: ["health", owner, repo],
    queryFn: async () => {
      const res = await fetch(`/api/health?owner=${owner}&repo=${repo}`)
      if (!res.ok) throw new Error("Failed to fetch repo health")
      return res.json()
    },
  })
}
