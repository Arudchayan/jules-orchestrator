import { useEffect, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { getJulesClient, type Activity } from "@/lib/jules-api"

export function useSessionActivities(
  sessionId: string,
  client: ReturnType<typeof getJulesClient>
) {
  const [activities, setActivities] = useState<Activity[]>([])
  const [nextPageToken, setNextPageToken] = useState<string | undefined>()
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [hasLoadedMore, setHasLoadedMore] = useState(false)
  const seenActivityIdsRef = useRef<Set<string>>(new Set())

  const { data: activitiesData } = useQuery({
    queryKey: ["activities", sessionId],
    queryFn: () => client?.listActivities(`sessions/${sessionId}`, 50),
    enabled: !!client && !!sessionId,
    refetchInterval: 10000,
    refetchIntervalInBackground: false,
  })

  useEffect(() => {
    setActivities([])
    setNextPageToken(undefined)
    setHasLoadedMore(false)
    seenActivityIdsRef.current = new Set()
  }, [sessionId])

  useEffect(() => {
    if (!activitiesData) return
    if (!hasLoadedMore) {
      const fresh = activitiesData.activities || []
      seenActivityIdsRef.current.clear()
      for (const a of fresh) {
        seenActivityIdsRef.current.add(a.id)
      }
      setActivities(fresh)
      setNextPageToken(activitiesData.nextPageToken)
    } else {
      const newActivities = activitiesData.activities.filter(
        (a) => !seenActivityIdsRef.current.has(a.id)
      )
      if (newActivities.length > 0) {
        for (const a of newActivities) seenActivityIdsRef.current.add(a.id)
        setActivities((prev) => [...prev, ...newActivities])
      }
    }
  }, [activitiesData, hasLoadedMore])

  const handleLoadMore = async () => {
    if (!client || !nextPageToken || isLoadingMore) return
    setIsLoadingMore(true)
    try {
      setHasLoadedMore(true)
      const data = await client.listActivities(
        `sessions/${sessionId}`,
        50,
        nextPageToken
      )
      const newActivities = data.activities.filter(
        (a) => !seenActivityIdsRef.current.has(a.id)
      )
      if (newActivities.length > 0) {
        for (const a of newActivities) seenActivityIdsRef.current.add(a.id)
        setActivities((prev) => [...prev, ...newActivities])
      }
      setNextPageToken(data.nextPageToken)
    } finally {
      setIsLoadingMore(false)
    }
  }

  return { activities, nextPageToken, isLoadingMore, handleLoadMore }
}
