"use client"

import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { useState, useMemo } from "react"
import { getJulesClient, getSourceId } from "@/modules/jules-bridge"

export function useSessionSources(sourceFilter: string) {
  const client = getJulesClient()
  const [selectedSource, setSelectedSource] = useState<string>("")

  const sourcesQuery = useInfiniteQuery({
    queryKey: ["sources", sourceFilter],
    queryFn: ({ pageParam }) =>
      client?.listSources(20, sourceFilter, pageParam) ||
      Promise.resolve({ sources: [] }),
    getNextPageParam: (lastPage) => lastPage.nextPageToken ?? undefined,
    enabled: !!client,
    initialPageParam: undefined as string | undefined,
  })

  const sources = useMemo(
    () => sourcesQuery.data?.pages.flatMap((page) => page.sources || []) ?? [],
    [sourcesQuery.data]
  )
  const sourcesLoading = sourcesQuery.isLoading
  const sourcesFetching = sourcesQuery.isFetching && !sourcesQuery.isFetchingNextPage
  const sourcesFetched = sourcesQuery.isFetched

  const selectedSourceObj = useMemo(() => {
    for (const s of sources) {
      if (s.name === selectedSource) return s;
    }
    return undefined;
  }, [sources, selectedSource])

  const selectedSourceId = selectedSourceObj ? getSourceId(selectedSourceObj) : ""

  const { data: sourceDetails, isLoading: sourceLoading } = useQuery({
    queryKey: ["source", selectedSourceId],
    queryFn: () => client?.getSource(selectedSourceId) ?? Promise.resolve(null),
    enabled: !!client && !!selectedSourceId,
  })

  return {
    selectedSource,
    setSelectedSource,
    sources,
    sourcesLoading,
    sourcesFetching,
    sourcesFetched,
    selectedSourceObj,
    selectedSourceId,
    sourceDetails,
    sourceLoading,
    fetchNextPage: sourcesQuery.fetchNextPage,
    hasNextPage: sourcesQuery.hasNextPage,
    isFetchingNextPage: sourcesQuery.isFetchingNextPage,
  }
}
