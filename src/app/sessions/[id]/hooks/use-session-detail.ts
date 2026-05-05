import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { useSessionActivities } from "./use-session-activities"
import { useSessionMutations } from "./use-session-mutations"

import { getJulesClient } from "@/lib/jules-api"

const ACTIVE_STATES = [
  "QUEUED",
  "PLANNING",
  "IN_PROGRESS",
  "AWAITING_PLAN_APPROVAL",
  "AWAITING_USER_FEEDBACK",
]

export function useSessionDetail(sessionId: string) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const client = getJulesClient()

  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)

  const {
    data: session,
    isLoading: sessionLoading,
    isError: sessionIsError,
    refetch: refetchSession,
  } = useQuery({
    queryKey: ["session", sessionId],
    queryFn: () => client?.getSession(`sessions/${sessionId}`),
    enabled: !!client && !!sessionId,
    refetchInterval: 10000,
    refetchIntervalInBackground: false,
  })

  const { data: activityDetail, isLoading: activityLoading } = useQuery({
    queryKey: ["activity", sessionId, selectedActivityId],
    queryFn: () => client?.getActivity(`sessions/${sessionId}`, selectedActivityId ?? ""),
    enabled: !!client && !!sessionId && !!selectedActivityId,
  })

  const { activities, nextPageToken, isLoadingMore, handleLoadMore } =
    useSessionActivities(sessionId, client)

  const mutations = useSessionMutations(sessionId, client, queryClient, router)

  const needsApproval = session?.state === "AWAITING_PLAN_APPROVAL"
  const isPaused = session?.state === "PAUSED"
  const isActive = ACTIVE_STATES.includes(session?.state ?? "")
  const outputs = session?.outputs ?? []

  const handleTimelineJump = (activityId: string) => {
    const element = document.getElementById(`activity-${activityId}`)
    element?.scrollIntoView({ behavior: "smooth", block: "center" })
  }

  return {
    session,
    sessionLoading,
    sessionIsError,
    refetchSession,
    activityDetail,
    activityLoading,
    activities,
    nextPageToken,
    isLoadingMore,
    handleLoadMore,
    ...mutations,
    selectedActivityId,
    setSelectedActivityId,
    isDeleteModalOpen,
    setIsDeleteModalOpen,
    needsApproval,
    isPaused,
    isActive,
    outputs,
    handleTimelineJump,
  }
}
