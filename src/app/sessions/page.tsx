"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AlertCircle, Bot, Plus, Search, Send } from "lucide-react"
import Link from "next/link"
import { useEffect, useMemo, useState, useSyncExternalStore } from "react"

import { useToast } from "@/components/toast"
import { PageHeader } from "@/components/page-header"
import { AssistantPanel } from "@/components/assistant-panel"
import { OnboardingTour } from "@/components/onboarding-tour"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import {
  SESSIONS_LIST_REFETCH_MS_ACTIVE,
  SESSIONS_LIST_REFETCH_MS_IDLE,
  SESSIONS_PAGE_SIZE,
} from "@/lib/constants"
import { getJulesClient, getSessionId, hasApiKey, type Session } from "@/lib/jules-api"
import { useIsMobile } from "@/hooks/use-mobile"

import { SessionsBulkMessageDialog } from "./components/sessions-bulk-message-dialog"
import { SessionsDeleteDialog } from "./components/sessions-delete-dialog"
import { SessionsDesktopTable } from "./components/sessions-desktop-table"
import { SessionsErrorBanner } from "./components/sessions-error-banner"
import { SessionsGroupedByRepoList } from "./components/sessions-grouped-by-repo-list"
import { getRepoLabelForSession } from "./components/sessions-get-repo-label"
import { SessionsListEmptyState } from "./components/sessions-list-empty-state"
import { SessionsLoadMoreSection } from "./components/sessions-load-more-section"
import { SessionsMobileList } from "./components/sessions-mobile-list"
import type { SearchableSession } from "./components/sessions-page-types"
import { SessionsOverviewToolbar } from "./components/sessions-overview-toolbar"
import { SessionsTableToolbar } from "./components/sessions-table-toolbar"
import { ACTIVE_STATES, sessionsTourSteps } from "./sessions-constants"

export default function SessionsPage() {
  const hasConfiguredApiKey = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("storage", onStoreChange)
      return () => window.removeEventListener("storage", onStoreChange)
    },
    () => hasApiKey(),
    () => false,
  )
  const client = useMemo(
    () => (hasConfiguredApiKey ? getJulesClient() : null),
    [hasConfiguredApiKey],
  )
  const [filter, setFilter] = useState<string>("all")
  const [search, setSearch] = useState("")
  const [groupByRepo, setGroupByRepo] = useState(false)
  const [sessions, setSessions] = useState<Session[]>([])
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null)
  const [isBulkMessageDialogOpen, setIsBulkMessageDialogOpen] = useState(false)
  const [bulkMessage, setBulkMessage] = useState("")
  const [pagination, setPagination] = useState({
    page: 1,
    limit: SESSIONS_PAGE_SIZE,
    nextPageToken: undefined as string | undefined,
  })
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const isMobile = useIsMobile()
  const [mounted, setMounted] = useState(false)
  const toast = useToast()

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (isMobile && groupByRepo) {
      setGroupByRepo(false)
    }
  }, [isMobile, groupByRepo])

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["sessions"],
    queryFn: () => client?.listSessions(pagination.limit) || Promise.resolve({ sessions: [] }),
    enabled: !!client,
    refetchInterval: (query) => {
      const list = query.state.data?.sessions ?? []
      const hasActive = list.some((s) => ACTIVE_STATES.has(s.state))
      return hasActive ? SESSIONS_LIST_REFETCH_MS_ACTIVE : SESSIONS_LIST_REFETCH_MS_IDLE
    },
    refetchIntervalInBackground: false,
  })

  const deleteSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      if (!client) {
        throw new Error("Jules client is not available")
      }
      return client.deleteSession(`sessions/${sessionId}`)
    },
    onMutate: async (sessionId) => {
      await queryClient.cancelQueries({ queryKey: ["sessions"] })
      const previousSessions = queryClient.getQueryData<{ sessions: Session[] }>([
        "sessions",
      ])
      const previousLocalSessions = sessions
      queryClient.setQueryData<{ sessions: Session[] }>(["sessions"], (old) => {
        if (!old) return old
        return {
          ...old,
          sessions: old.sessions.filter(
            (session) => getSessionId(session) !== sessionId
          ),
        }
      })
      setSessions((current) =>
        current.filter((session) => getSessionId(session) !== sessionId)
      )
      return { previousSessions, previousLocalSessions }
    },
    onError: (_error, _sessionId, context) => {
      if (context?.previousSessions) {
        queryClient.setQueryData(["sessions"], context.previousSessions)
      }
      if (context?.previousLocalSessions) {
        setSessions(context.previousLocalSessions)
      }
    },
    onSettled: () => {
      setSessionToDelete(null)
      queryClient.invalidateQueries({ queryKey: ["sessions"] })
    },
  })

  const waitingForFeedbackSessions = useMemo(
    () => sessions.filter((session) => session.state === "AWAITING_USER_FEEDBACK"),
    [sessions],
  )

  const bulkMessageMutation = useMutation({
    mutationFn: async ({ message, sessionIds }: { message: string, sessionIds: string[] }) => {
      if (!client) {
        throw new Error("Jules client is not available")
      }

      const results = await Promise.allSettled(
        sessionIds.map((sessionId) => client.sendMessage(`sessions/${sessionId}`, message)),
      )

      const successCount = results.filter((result) => result.status === "fulfilled").length

      return {
        successCount,
        failureCount: results.length - successCount,
      }
    },
    onSuccess: ({ successCount, failureCount }) => {
      if (successCount > 0 && failureCount === 0) {
        toast.success(
          "Messages sent",
          `Sent your message to ${successCount} waiting session${successCount === 1 ? "" : "s"}.`,
        )
        setIsBulkMessageDialogOpen(false)
        setBulkMessage("")
        return
      }

      if (successCount > 0) {
        toast.warning(
          "Some messages failed",
          `Sent ${successCount}; ${failureCount} failed.`,
        )
        setIsBulkMessageDialogOpen(false)
        setBulkMessage("")
        return
      }

      toast.error(
        "Messages not sent",
        `Failed to send your message to ${failureCount} waiting session${failureCount === 1 ? "" : "s"}.`,
      )
    },
    onError: () => {
      toast.error("Messages not sent", "Unable to reach Jules right now.")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["sessions"] })
    },
  })

  useEffect(() => {
    const latestSessions = data?.sessions || []

    setSessions((previousSessions) => {
      if (previousSessions.length === 0) {
        return latestSessions
      }

      const latestIds = new Set(latestSessions.map((session) => getSessionId(session)))
      const appendedSessions = previousSessions.filter(
        (session) => !latestIds.has(getSessionId(session))
      )

      return [...latestSessions, ...appendedSessions]
    })
    setPagination((prev) => ({
      ...prev,
      page: prev.page === 1 ? 1 : prev.page,
      nextPageToken: prev.page === 1 ? data?.nextPageToken : prev.nextPageToken,
    }))
    setLoadMoreError(null)
  }, [data])

  const searchableSessions: SearchableSession[] = useMemo(() => {
    return sessions.map((session) => ({
      ...session,
      _searchIndex: (
        (session.title || "") +
        " " +
        (session.prompt || "") +
        " " +
        getRepoLabelForSession(session)
      ).toLowerCase(),
      _createTimeMs: Date.parse(session.createTime)
    }))
  }, [sessions])

  const filteredSessions = useMemo(() => {
    const searchLower = search.toLowerCase()
    return searchableSessions.filter((session) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "active" && ACTIVE_STATES.has(session.state)) ||
        session.state === filter

      const matchesSearch = !searchLower || session._searchIndex.includes(searchLower)

      return matchesFilter && matchesSearch
    })
  }, [searchableSessions, filter, search])

  const groupedSessions = useMemo(() => {
    if (!groupByRepo) return []
    const groups = new Map<string, SearchableSession[]>()
    filteredSessions.forEach((session) => {
      const repoLabel = getRepoLabelForSession(session)
      const group = groups.get(repoLabel)
      if (group) {
        group.push(session)
      } else {
        groups.set(repoLabel, [session])
      }
    })
    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (a === "Unknown repository") return 1
      if (b === "Unknown repository") return -1
      return a.localeCompare(b)
    })
  }, [filteredSessions, groupByRepo])

  const filterOptions = [
    { value: "all", label: "All" },
    { value: "active", label: "Active" },
    { value: "COMPLETED", label: "Completed" },
    { value: "FAILED", label: "Failed" },
  ]

  const errorMessage = error instanceof Error ? error.message : "Unknown error"

  const counts = useMemo(() => {
    let active = 0;
    let review = 0;
    let failed = 0;

    for (const session of filteredSessions) {
      if (ACTIVE_STATES.has(session.state)) active++;
      if (session.state === "AWAITING_PLAN_APPROVAL" || session.state === "AWAITING_USER_FEEDBACK") review++;
      if (session.state === "FAILED") failed++;
    }

    return {
      activeSessionsCount: active,
      awaitingReviewCount: review,
      failedSessionsCount: failed,
    };
  }, [filteredSessions]);

  const { activeSessionsCount, awaitingReviewCount, failedSessionsCount } = counts;

  const waitingForFeedbackCount = waitingForFeedbackSessions.length
  const trimmedBulkMessage = bulkMessage.trim()

  const handleBulkDialogOpenChange = (open: boolean) => {
    if (bulkMessageMutation.isPending) return
    setIsBulkMessageDialogOpen(open)
    if (!open) {
      setBulkMessage("")
    }
  }

  const handleBulkMessageSubmit = () => {
    if (!trimmedBulkMessage || waitingForFeedbackCount === 0) return

    bulkMessageMutation.mutate({
      message: trimmedBulkMessage,
      sessionIds: waitingForFeedbackSessions.map((session) => getSessionId(session)),
    })
  }

  const handleLoadMore = async () => {
    if (!client || !pagination.nextPageToken) return
    setIsLoadingMore(true)
    setLoadMoreError(null)
    try {
      const nextPage = await client.listSessions(pagination.limit, pagination.nextPageToken)
      setSessions((prev) => {
        const existingIds = new Set(prev.map((session) => getSessionId(session)))
        const dedupedNewSessions = (nextPage.sessions || []).filter(
          (session) => !existingIds.has(getSessionId(session))
        )
        return [...prev, ...dedupedNewSessions]
      })
      setPagination((prev) => ({
        ...prev,
        page: prev.page + 1,
        nextPageToken: nextPage.nextPageToken,
      }))
    } catch (err) {
      setLoadMoreError(err instanceof Error ? err.message : "Unable to load more sessions.")
    } finally {
      setIsLoadingMore(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <OnboardingTour steps={sessionsTourSteps} storageKey="onboarding.sessions.v1" />
      <PageHeader title="Sessions" eyebrow="Delivery">
        <Button
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => setIsBulkMessageDialogOpen(true)}
          disabled={waitingForFeedbackCount === 0 || bulkMessageMutation.isPending}
        >
          {bulkMessageMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : <Send className="mr-2 h-4 w-4" />}
          Message waiting for feedback
        </Button>
        <Button asChild size="sm" className="rounded-xl" data-tour="sessions-new">
          <Link href="/sessions/new">
            <Plus className="mr-2 h-4 w-4" /> New Session
          </Link>
        </Button>
      </PageHeader>

      {isError && (
        <SessionsErrorBanner message={errorMessage} onRetry={() => refetch()} />
      )}

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <SessionsOverviewToolbar
          visibleCount={filteredSessions.length}
          activeSessionsCount={activeSessionsCount}
          awaitingReviewCount={awaitingReviewCount}
          failedSessionsCount={failedSessionsCount}
          search={search}
          onSearchChange={setSearch}
          filter={filter}
          onFilterChange={setFilter}
          filterOptions={filterOptions}
          groupByRepo={groupByRepo}
          onGroupByRepoToggle={() => setGroupByRepo((prev) => !prev)}
          isMobile={isMobile}
        />

        <AssistantPanel title="Assistant" contextLabel="Sessions" />
      </div>

      <section className="overflow-hidden rounded-[1.75rem] border border-border/70 bg-card/85 shadow-token-sm" data-tour="sessions-table">
        <SessionsTableToolbar
          hasActiveFilters={Boolean(search || filter !== "all")}
          onClearFilters={() => { setSearch(""); setFilter("all") }}
        />

        <div className="p-3 md:p-4">
          {isLoading ? (
            <div className="space-y-3 p-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : filteredSessions.length > 0 ? (
            groupByRepo ? (
              <SessionsGroupedByRepoList
                groupedSessions={groupedSessions}
                onFilterByRepoLabel={setSearch}
                onRequestDelete={setSessionToDelete}
              />
            ) : mounted && isMobile ? (
              <SessionsMobileList
                sessions={filteredSessions}
                getRepoLabel={getRepoLabelForSession}
                onRequestDelete={setSessionToDelete}
              />
            ) : (
              <SessionsDesktopTable
                sessions={filteredSessions}
                getRepoLabel={getRepoLabelForSession}
                onRequestDelete={setSessionToDelete}
              />
            )
          ) : (
            <SessionsListEmptyState
              client={client}
              hasConfiguredApiKey={hasConfiguredApiKey}
              hasSearchOrFilter={Boolean(search || filter !== "all")}
              iconWhenNoClient={AlertCircle}
              iconWhenFiltered={Search}
              iconWhenEmpty={Bot}
              onClearFilters={() => { setSearch(""); setFilter("all") }}
            />
          )}
        </div>
      </section>

      <SessionsLoadMoreSection
        visible={filteredSessions.length > 0 && Boolean(pagination.nextPageToken)}
        isLoadingMore={isLoadingMore}
        loadMoreError={loadMoreError}
        onLoadMore={handleLoadMore}
      />

      <SessionsBulkMessageDialog
        open={isBulkMessageDialogOpen}
        onOpenChange={handleBulkDialogOpenChange}
        waitingForFeedbackCount={waitingForFeedbackCount}
        bulkMessage={bulkMessage}
        onBulkMessageChange={setBulkMessage}
        trimmedBulkMessage={trimmedBulkMessage}
        isPending={bulkMessageMutation.isPending}
        onSubmit={handleBulkMessageSubmit}
      />

      <SessionsDeleteDialog
        open={!!sessionToDelete}
        onOpenChange={(open) => {
          if (!open) setSessionToDelete(null)
        }}
        isDeleting={deleteSessionMutation.isPending}
        onConfirm={() => {
          if (sessionToDelete) deleteSessionMutation.mutate(sessionToDelete)
        }}
      />
    </div>
  )
}
