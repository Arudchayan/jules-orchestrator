"use client"

import { useInfiniteQuery } from "@tanstack/react-query"
import { useMemo } from "react"

import { getJulesClient, type Activity } from "@/lib/jules-api"

export function useSessionActivities(
  sessionId: string,
  client: ReturnType<typeof getJulesClient>
) {
  const activitiesQuery = useInfiniteQuery({
    queryKey: ["activities", sessionId],
    queryFn: ({ pageParam }) =>
      client?.listActivities(`sessions/${sessionId}`, 50, pageParam) ||
      Promise.resolve({ activities: [] }),
    getNextPageParam: (lastPage) => lastPage.nextPageToken ?? undefined,
    enabled: !!client && !!sessionId,
    initialPageParam: undefined as string | undefined,
    refetchInterval: 10000,
    refetchIntervalInBackground: false,
    // Keep data fresh during polling
    staleTime: 5000,
  })

  // Flatten pages into a single activities array
  // Note: listActivities returns NEWEST first, so we might need to handle reverse for some UI
  const activities = useMemo(() => {
    const all = activitiesQuery.data?.pages.flatMap((page) => page.activities || []) ?? []
    
    // Deduplicate activities by ID (especially important when polling while loading more)
    const seen = new Set<string>()
    return all.filter((a) => {
      if (seen.has(a.id)) return false
      seen.add(a.id)
      return true
    })
  }, [activitiesQuery.data?.pages])

  const isLoadingMore = activitiesQuery.isFetchingNextPage
  const hasMore = activitiesQuery.hasNextPage

  const handleLoadMore = () => {
    if (hasMore && !isLoadingMore) {
      activitiesQuery.fetchNextPage()
    }
  }

  return {
    activities,
    isLoadingMore,
    hasMore,
    handleLoadMore,
    isFetching: activitiesQuery.isFetching,
    isError: activitiesQuery.isError,
    refetch: activitiesQuery.refetch
  }
}
