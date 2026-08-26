import { useQuery } from "@tanstack/react-query"

import {
  DASHBOARD_REFETCH_MS_ACTIVE,
  DASHBOARD_REFETCH_MS_IDLE,
  JULES_ACTIVE_SESSION_STATES,
} from "@/lib/constants"
import { fetchSessionsForDashboardCatalog } from "@/lib/fetch-sessions-for-dashboard-chart"
import type { JulesClient } from "@/modules/jules-bridge"

/** Shared by Overview and Sessions so counts use the same Jules payload. */
export const JULES_SESSIONS_CATALOG_QUERY_KEY = ["jules", "sessions", "catalog"] as const

export type JulesSessionsCatalogOptions = {
  refetchActiveMs?: number
  refetchIdleMs?: number
  enabled?: boolean
}

export function useJulesSessionsCatalog(
  client: JulesClient | null,
  options?: JulesSessionsCatalogOptions,
) {
  const refetchActiveMs = options?.refetchActiveMs ?? DASHBOARD_REFETCH_MS_ACTIVE
  const refetchIdleMs = options?.refetchIdleMs ?? DASHBOARD_REFETCH_MS_IDLE

  return useQuery({
    queryKey: JULES_SESSIONS_CATALOG_QUERY_KEY,
    queryFn: async () => {
      if (!client) {
        return { sessions: [] as const, nextPageToken: undefined as string | undefined }
      }
      return fetchSessionsForDashboardCatalog(client)
    },
    enabled: (options?.enabled ?? true) && !!client,
    refetchInterval: (query) => {
      const list = query.state.data?.sessions ?? []
      const hasActive = list.some((s) => JULES_ACTIVE_SESSION_STATES.has(s.state))
      return hasActive ? refetchActiveMs : refetchIdleMs
    },
    refetchIntervalInBackground: false,
  })
}
