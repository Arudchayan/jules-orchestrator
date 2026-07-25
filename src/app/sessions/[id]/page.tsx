"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AlertCircle } from "lucide-react"
import { toast } from "sonner"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useState, useRef, useCallback } from "react"

import { useBreadcrumbSessionDetailTitle } from "@/components/breadcrumb-detail-context"
import { ErrorBoundary } from "@/components/error-boundary"
import { ChatFeed } from "./components/chat-feed"
import { MiniTimeline } from "./components/mini-timeline"
import { PullRequestOutputs } from "./components/pr-outputs"
import { SessionHeader } from "./components/session-header"
import { SessionStatePanel } from "./components/session-state-panel"
import { FailureSummary } from "./components/failure-summary"
import { ActionRequiredPanel } from "./components/action-required-panel"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { usePageVisibility } from "@/hooks/use-page-visibility"
import { JULES_SESSIONS_CATALOG_QUERY_KEY } from "@/hooks/use-jules-sessions-catalog"
import {
  JULES_ACTIVE_SESSION_STATES,
  SESSION_DETAIL_REFETCH_MS_ACTIVE,
} from "@/lib/constants"
import { getJulesClient, getSessionId, type Activity, type Session } from "@/lib/jules-api"
import {
  CompletedHero,
  FailedHero,
  KeyboardHelpOverlay,
  NeedsFeedbackHero,
  PlanApprovalHero,
} from "@/modules/session-ops"
import {
  createOptimisticActivity,
  isOptimisticActivityId,
  reconcileActivities,
  rebuildSeenIds,
  type OptimisticMeta,
} from "./optimistic-activity"

function AssistantPanelFallback() {
  return (
    <Card className="border-dashed bg-card/60">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-20" />
        </div>
        <Skeleton className="h-3 w-full max-w-md" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </CardContent>
    </Card>
  )
}

function ChatInputFallback() {
  return (
    <div className="border-t bg-background px-3 py-3 md:px-4 lg:px-6">
      <Skeleton className="h-12 w-full rounded-xl" />
    </div>
  )
}

function ActivityDetailFallback() {
  return (
    <div className="space-y-3 py-8" aria-busy="true" aria-label="Loading activity">
      <Skeleton className="h-5 w-[75%]" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-32 w-full rounded-lg" />
    </div>
  )
}

const AssistantPanel = dynamic(
  () => import("@/components/assistant-panel").then((module) => module.AssistantPanel),
  { ssr: false, loading: () => <AssistantPanelFallback /> }
)

const ChatInput = dynamic(
  () => import("./components/chat-input").then((module) => module.ChatInput),
  { ssr: false, loading: () => <ChatInputFallback /> }
)

const ActivityDetail = dynamic(
  () => import("./components/activity-detail").then((module) => module.ActivityDetail),
  { ssr: false, loading: () => <ActivityDetailFallback /> }
)

function truncateForBreadcrumb(value: string, max: number) {
  if (value.length <= max) return value
  return `${value.slice(0, max - 1)}\u2026`
}

/* ------------------------------------------------------------------ */
/*  Loading / Error states                                            */
/* ------------------------------------------------------------------ */

function SessionLoadingState() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-6 px-4 py-8"
      aria-busy="true"
      aria-label="Loading session"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-24 rounded-xl" />
          <Skeleton className="h-10 w-24 rounded-xl" />
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,320px)]">
        <div className="space-y-4">
          <Skeleton className="min-h-[280px] w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
        <Skeleton className="hidden min-h-[320px] w-full rounded-xl lg:block" />
      </div>
    </div>
  )
}

function SessionErrorState({
  error,
  onReconnect,
}: {
  error: unknown
  onReconnect: () => void
}) {
  return (
    <div className="max-w-2xl mx-auto py-20 px-6">
      <Card className="border-destructive/50 bg-destructive/10">
        <CardHeader>
          <CardTitle className="text-destructive flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            Connection Interrupted
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            {error instanceof Error
              ? error.message
              : "The secure connection to the Jules Orchestrator was lost. This can happen if:"}
          </p>
          <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
            <li>Your API key is invalid or has expired</li>
            <li>The Jules backend is temporarily unavailable</li>
            <li>Your session timed out</li>
          </ul>
          <div className="flex gap-3">
            <Button onClick={onReconnect}>Reconnect</Button>
            <Button asChild variant="secondary">
              <Link href="/settings">Check API Key</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/sessions">Back to Sessions</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Hook for session detail page state & mutations                    */
/* ------------------------------------------------------------------ */

function useSessionDetail(sessionId: string, router: ReturnType<typeof useRouter>) {
  const queryClient = useQueryClient()
  const client = getJulesClient()
  const isPageVisible = usePageVisibility()

  const [message, setMessage] = useState("")
  const [activities, setActivities] = useState<Activity[]>([])
  const [nextPageToken, setNextPageToken] = useState<string | undefined>()
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [hasLoadedMore, setHasLoadedMore] = useState(false)
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [optimisticMeta, setOptimisticMeta] = useState<Record<string, OptimisticMeta>>({})
  const seenActivityIdsRef = useRef<Set<string>>(new Set())

  const sessionRefetchInterval = useCallback(
    (query: { state: { data: Session | undefined } }): number | false => {
      if (!isPageVisible) return false
      const state = query.state.data?.state
      if (state && !JULES_ACTIVE_SESSION_STATES.has(state)) return false
      return SESSION_DETAIL_REFETCH_MS_ACTIVE
    },
    [isPageVisible],
  )

  const activitiesRefetchInterval = useCallback((): number | false => {
    if (!isPageVisible) return false
    const current = queryClient.getQueryData<Session>(["session", sessionId])
    if (current && !JULES_ACTIVE_SESSION_STATES.has(current.state)) return false
    return SESSION_DETAIL_REFETCH_MS_ACTIVE
  }, [isPageVisible, queryClient, sessionId])

  // Fetch session
  const {
    data: session,
    isLoading: sessionLoading,
    isError: sessionIsError,
    error: sessionError,
    refetch: refetchSession,
  } = useQuery({
    queryKey: ["session", sessionId],
    queryFn: async () => {
      if (!client) throw new Error("Jules client unavailable")
      return client.getSession(`sessions/${sessionId}`)
    },
    enabled: !!client && !!sessionId,
    staleTime: 5000,
    refetchInterval: sessionRefetchInterval,
    refetchIntervalInBackground: false,
  })

  // Fetch activities
  const {
    data: activitiesData,
  } = useQuery({
    queryKey: ["activities", sessionId],
    queryFn: async () => {
      if (!client) throw new Error("Jules client unavailable")
      return client.listActivities(`sessions/${sessionId}`, 50)
    },
    enabled: !!client && !!sessionId,
    staleTime: 5000,
    refetchInterval: activitiesRefetchInterval,
    refetchIntervalInBackground: false,
  })

  /* ---- Effects ---- */

  useEffect(() => {
    setActivities([])
    setNextPageToken(undefined)
    setHasLoadedMore(false)
    setOptimisticMeta({})
    seenActivityIdsRef.current.clear()
  }, [sessionId])

  useEffect(() => {
    if (!activitiesData) return
    const fresh = activitiesData.activities ?? []
    setActivities((prev) => {
      const merged = reconcileActivities(fresh, prev, hasLoadedMore)
      seenActivityIdsRef.current = rebuildSeenIds(merged)
      return merged
    })
    if (!hasLoadedMore) {
      setNextPageToken(activitiesData.nextPageToken)
    }
  }, [activitiesData, hasLoadedMore])

  /* ---- Handlers ---- */

  const handleLoadMore = useCallback(async () => {
    if (!client || !nextPageToken || isLoadingMore) return
    setIsLoadingMore(true)
    try {
      setHasLoadedMore(true)
      const data = await client.listActivities(
        `sessions/${sessionId}`,
        50,
        nextPageToken
      )
      const page = data.activities ?? []
      const newActivities = page.filter(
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
  }, [client, sessionId, nextPageToken, isLoadingMore])

  const sendPrompt = useCallback(
    async (prompt: string, existingOptimisticId?: string) => {
      if (!client || !prompt.trim()) return

      let optimisticId = existingOptimisticId
      if (!optimisticId) {
        const optimistic = createOptimisticActivity(prompt, sessionId)
        optimisticId = optimistic.id
        seenActivityIdsRef.current.add(optimisticId)
        setActivities((prev) => [...prev, optimistic])
        setOptimisticMeta((meta) => ({
          ...meta,
          [optimisticId!]: { status: "pending", prompt },
        }))
        setMessage("")
      } else {
        setOptimisticMeta((meta) => ({
          ...meta,
          [optimisticId!]: { status: "pending", prompt },
        }))
      }

      try {
        await client.sendMessage(`sessions/${sessionId}`, prompt)
        // Remove optimistic bubble by id — server echo arrives via poll/invalidation
        seenActivityIdsRef.current.delete(optimisticId)
        setActivities((prev) => prev.filter((a) => a.id !== optimisticId))
        setOptimisticMeta((meta) => {
          const next = { ...meta }
          delete next[optimisticId!]
          return next
        })
        queryClient.invalidateQueries({ queryKey: ["activities", sessionId] })
      } catch (error: unknown) {
        setOptimisticMeta((meta) => ({
          ...meta,
          [optimisticId!]: {
            status: "error",
            prompt,
            errorMessage: error instanceof Error ? error.message : "An unexpected error occurred",
          },
        }))
        toast.error("Failed to send message", {
          description: error instanceof Error ? error.message : "An unexpected error occurred",
        })
      }
    },
    [client, queryClient, sessionId],
  )

  const handleOptimisticRetry = useCallback(
    (activityId: string) => {
      const meta = optimisticMeta[activityId]
      if (!meta) return
      void sendPrompt(meta.prompt, activityId)
    },
    [optimisticMeta, sendPrompt],
  )

  /* ---- Queries ---- */

  const { data: activityDetail, isLoading: activityLoading } = useQuery({
    queryKey: ["activity", sessionId, selectedActivityId],
    queryFn: () =>
      client?.getActivity(`sessions/${sessionId}`, selectedActivityId ?? ""),
    enabled: !!client && !!sessionId && !!selectedActivityId && !isOptimisticActivityId(selectedActivityId ?? ""),
  })

  /* ---- Mutations ---- */

  const sendMutation = useMutation({
    mutationFn: async () => {
      await sendPrompt(message)
    },
  })

  const { mutate: approvePlan, isPending: approvePending } = useMutation({
    mutationFn: async () => {
      if (!client) return
      await client.approvePlan(`sessions/${sessionId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session", sessionId] })
      queryClient.invalidateQueries({ queryKey: ["activities", sessionId] })
    },
    onError: (error: unknown) => {
      toast.error("Failed to approve plan", {
        description: error instanceof Error ? error.message : "An unexpected error occurred",
      })
    },
  })

  const pauseMutation = useMutation({
    mutationFn: async () => {
      if (!client) return
      await client.pauseSession(`sessions/${sessionId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session", sessionId] })
    },
    onError: (error: unknown) => {
      toast.error("Failed to pause session", {
        description: error instanceof Error ? error.message : "An unexpected error occurred",
      })
    },
  })

  const resumeMutation = useMutation({
    mutationFn: async () => {
      if (!client) return
      await client.resumeSession(`sessions/${sessionId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session", sessionId] })
    },
    onError: (error: unknown) => {
      toast.error("Failed to resume session", {
        description: error instanceof Error ? error.message : "An unexpected error occurred",
      })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!client) return
      await client.deleteSession(`sessions/${sessionId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: JULES_SESSIONS_CATALOG_QUERY_KEY })
      router.push("/sessions")
    },
    onError: (error: unknown) => {
      toast.error("Failed to delete session", {
        description: error instanceof Error ? error.message : "An unexpected error occurred",
      })
    },
  })

  return {
    session,
    sessionLoading,
    sessionIsError,
    sessionError,
    refetchSession,
    message,
    setMessage,
    activities,
    nextPageToken,
    isLoadingMore,
    selectedActivityId,
    setSelectedActivityId,
    isDeleteModalOpen,
    setIsDeleteModalOpen,
    handleLoadMore,
    activityDetail,
    activityLoading,
    sendMutation,
    optimisticMeta,
    handleOptimisticRetry,
    approvePlan,
    approvePending,
    pauseMutation,
    resumeMutation,
    deleteMutation,
  }
}

/* ------------------------------------------------------------------ */
/*  Helper: derived session state booleans                            */
/* ------------------------------------------------------------------ */

function getSessionFlags(session: Session) {
  const needsApproval = session.state === "AWAITING_PLAN_APPROVAL"
  const isPaused = session.state === "PAUSED"
  const isActive = JULES_ACTIVE_SESSION_STATES.has(session.state)
  const outputs = session.outputs ?? []
  return { needsApproval, isPaused, isActive, outputs }
}

function getLatestAgentMessage(activities: Activity[]) {
  for (let index = activities.length - 1; index >= 0; index -= 1) {
    const message = activities[index]?.agentMessaged?.agentMessage?.trim()
    if (message) return message
  }
  return undefined
}

function getLatestFailureReason(activities: Activity[]) {
  for (let index = activities.length - 1; index >= 0; index -= 1) {
    const reason = activities[index]?.sessionFailed?.reason?.trim()
    if (reason) return reason
  }
  return undefined
}

function getPrimaryPullRequestUrl(session: Session) {
  return session.outputs?.find((output) => output.pullRequest?.url)?.pullRequest?.url
}

function focusSessionComposer() {
  document.getElementById("session-chat-composer")?.focus()
}

/* ------------------------------------------------------------------ */
/*  Main page component                                               */
/* ------------------------------------------------------------------ */

export default function SessionDetailPage() {
  const params = useParams()
  const router = useRouter()
  const sessionId = params.id as string
  const { setSessionDetailTitle } = useBreadcrumbSessionDetailTitle()

  const {
    session,
    sessionLoading,
    sessionIsError,
    sessionError,
    refetchSession,
    message,
    setMessage,
    activities,
    nextPageToken,
    isLoadingMore,
    selectedActivityId,
    setSelectedActivityId,
    isDeleteModalOpen,
    setIsDeleteModalOpen,
    handleLoadMore,
    activityDetail,
    activityLoading,
    sendMutation,
    optimisticMeta,
    handleOptimisticRetry,
    approvePlan,
    approvePending,
    pauseMutation,
    resumeMutation,
    deleteMutation,
  } = useSessionDetail(sessionId, router)

  const handleFocusReply = useCallback(() => {
    focusSessionComposer()
  }, [])

  const handleApprovePlanShortcut = useCallback(() => {
    if (session?.state !== "AWAITING_PLAN_APPROVAL" || approvePending) return
    approvePlan()
  }, [approvePending, approvePlan, session?.state])

  // Breadcrumb
  useEffect(() => {
    if (!session) {
      setSessionDetailTitle(null)
      return
    }
    const raw = session.title?.trim() || getSessionId(session)
    setSessionDetailTitle(truncateForBreadcrumb(raw, 48))
    return () => setSessionDetailTitle(null)
  }, [session, setSessionDetailTitle])

  if (sessionLoading) {
    return <SessionLoadingState />
  }

  if (sessionIsError || !session) {
    return <SessionErrorState error={sessionError} onReconnect={() => refetchSession()} />
  }

  const { needsApproval, isPaused, isActive, outputs } = getSessionFlags(session)
  const latestQuestion = getLatestAgentMessage(activities)
  const latestFailureReason = getLatestFailureReason(activities)
  const primaryPullRequestUrl = getPrimaryPullRequestUrl(session)
  const primaryExternalUrl = primaryPullRequestUrl ?? session.url
  const handleTimelineJump = (activityId: string) => {
    const element = document.getElementById(`activity-${activityId}`)
    element?.scrollIntoView({ behavior: "smooth", block: "center" })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <KeyboardHelpOverlay
        canApprovePlan={needsApproval && !approvePending}
        externalUrl={primaryExternalUrl}
        onApprovePlan={handleApprovePlanShortcut}
        onFocusReply={handleFocusReply}
      />
      <div className="z-20 shrink-0 border-b bg-background p-3 pb-3 md:p-4 md:pb-4 lg:p-6 lg:pb-4">
        <SessionHeader
          session={session}
          isPaused={isPaused}
          canPause={isActive}
          onPause={() => pauseMutation.mutate()}
          onResume={() => resumeMutation.mutate()}
          onDelete={() => setIsDeleteModalOpen(true)}
          onReply={handleFocusReply}
          pausePending={pauseMutation.isPending}
          resumePending={resumeMutation.isPending}
        />
      </div>

      {session.state === "AWAITING_USER_FEEDBACK" && (
        <div className="shrink-0 px-3 pt-3 md:px-4 md:pt-4 lg:px-6 lg:pt-4">
          <NeedsFeedbackHero
            session={session}
            latestQuestion={latestQuestion}
            onReply={handleFocusReply}
          />
        </div>
      )}

      {session.state === "AWAITING_PLAN_APPROVAL" && (
        <div className="shrink-0 px-3 pt-3 md:px-4 md:pt-4 lg:px-6 lg:pt-4">
          <PlanApprovalHero
            session={session}
            latestQuestion={latestQuestion}
            onApprove={() => approvePlan()}
            onReply={handleFocusReply}
            approvePending={approvePending}
          />
        </div>
      )}

      {session.state === "FAILED" && (
        <div className="shrink-0 px-3 pt-3 md:px-4 md:pt-4 lg:px-6 lg:pt-4">
          <FailedHero session={session} failReason={latestFailureReason} />
        </div>
      )}

      {session.state === "COMPLETED" && (
        <div className="shrink-0 px-3 pt-3 md:px-4 md:pt-4 lg:px-6 lg:pt-4">
          <CompletedHero session={session} prUrl={primaryPullRequestUrl} />
        </div>
      )}

      {session.state === "FAILED" && activities.length > 0 && (
        <div className="shrink-0 px-3 pt-3 md:px-4 md:pt-4 lg:px-6 lg:pt-4">
          <FailureSummary activities={activities} sessionId={sessionId} />
        </div>
      )}

      {(session.state === "AWAITING_USER_FEEDBACK" || session.state === "AWAITING_PLAN_APPROVAL") && (
        <div className="shrink-0 px-3 pt-3 md:px-4 md:pt-4 lg:px-6 lg:pt-4">
          <ActionRequiredPanel
            sessionTitle={session.title}
            lastMessage={latestQuestion}
            onReply={handleFocusReply}
            onApprove={() => approvePlan()}
            canApprove={needsApproval}
            approvePending={approvePending}
          />
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col">
        {session.state === "COMPLETED" && (
          <div className="shrink-0 px-3 pt-3 md:px-4 md:pt-4 lg:px-6">
            <ErrorBoundary variant="compact">
              <SessionStatePanel session={session} activities={activities} />
            </ErrorBoundary>
          </div>
        )}
        <div className="shrink-0 px-3 pt-3 md:px-4 lg:px-6">
          <ErrorBoundary variant="compact">
            <AssistantPanel
              title="Assistant"
              description="Summarize, explain, or suggest next steps."
              contextLabel="Session"
              sessionId={sessionId}
              sessionTitle={session.title}
              sessionState={session.state}
            />
          </ErrorBoundary>
        </div>
        {outputs.length > 0 && (
          <div className="shrink-0 px-3 pt-3 md:px-4 lg:px-6">
            <ErrorBoundary variant="compact">
              <PullRequestOutputs outputs={outputs} />
            </ErrorBoundary>
          </div>
        )}
        <ErrorBoundary variant="compact">
          <MiniTimeline activities={activities} onJump={handleTimelineJump} />
        </ErrorBoundary>
        <div className="flex min-h-0 flex-1 flex-col">
          <ErrorBoundary variant="compact">
            <ChatFeed
              activities={activities}
              isLoadingMore={isLoadingMore}
              hasMore={!!nextPageToken}
              onLoadMore={handleLoadMore}
              onApprovePlan={approvePlan}
              approvePending={approvePending}
              canApprove={needsApproval}
              onActivityClick={setSelectedActivityId}
              optimisticMeta={optimisticMeta}
              onOptimisticRetry={handleOptimisticRetry}
            />
          </ErrorBoundary>
          {isActive ? (
            <ErrorBoundary variant="compact">
              <ChatInput
                value={message}
                onChange={setMessage}
                onSend={() => sendMutation.mutate()}
                isPending={sendMutation.isPending}
                mode={session.state === "AWAITING_USER_FEEDBACK" ? "feedback" : "default"}
              />
            </ErrorBoundary>
          ) : null}
        </div>
      </div>

      {/* Artifact Detail Modal */}
      <Dialog open={!!selectedActivityId} onOpenChange={(open) => !open && setSelectedActivityId(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Activity Analysis</DialogTitle>
            <DialogDescription className="sr-only">Activity Analysis Details</DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-auto">
            {activityLoading ? (
              <ActivityDetailFallback />
            ) : activityDetail ? (
              <ActivityDetail activity={activityDetail} />
            ) : (
              <div className="py-20 text-center text-muted-foreground">
                <p className="text-sm">Information payload missing or unavailable.</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Session?</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this session? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
