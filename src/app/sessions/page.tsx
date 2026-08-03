"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { AlertCircle, Bot, Plus, Search, Send } from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"

import { toast } from "sonner"
import { PageHeader } from "@/components/page-header"
import { OnboardingTour } from "@/components/onboarding-tour"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useIsMobile } from "@/hooks/use-mobile"
import { useJulesApiKeyConfigured } from "@/hooks/use-jules-api-key"
import {
  JULES_SESSIONS_CATALOG_QUERY_KEY,
  useJulesSessionsCatalog,
} from "@/hooks/use-jules-sessions-catalog"
import {
  SESSIONS_LIST_REFETCH_MS_ACTIVE,
  SESSIONS_LIST_REFETCH_MS_IDLE,
  SESSIONS_PAGE_SIZE,
} from "@/lib/constants"
import type { JulesSessionsCatalogResult } from "@/lib/fetch-sessions-for-dashboard-chart"
import { getJulesClient, getSessionId, type Session } from "@/lib/jules-api"
import { summarizeJulesSessionsForCatalog } from "@/lib/session-charts"
import {
  compareSessionsForTriage,
  getSessionFilterCounts,
  getSessionPresentation,
  matchesSessionFilter,
  SESSION_FILTER_OPTIONS,
  type SessionFilterValue,
} from "@/lib/session-state"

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
import { sessionsTourSteps } from "./sessions-constants"

function AssistantPanelSkeleton() {
  return (
    <div className="hidden min-w-0 md:block">
      <div className="rounded-[1.75rem] border border-border/70 bg-card-gradient-muted shadow-token-sm">
        <div className="flex flex-col gap-4 p-4 md:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 shrink-0 rounded-2xl" />
                <div className="min-w-0 space-y-2">
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="h-6 w-36" />
                </div>
              </div>
            </div>
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
          <Skeleton className="h-9 w-52 rounded-full" />
          <div className="grid gap-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-11 rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

const AssistantPanel = dynamic(
  () => import("@/components/assistant-panel").then((mod) => mod.AssistantPanel),
  { ssr: false, loading: () => <AssistantPanelSkeleton /> }
)

export default function SessionsPage() {
  const hasConfiguredApiKey = useJulesApiKeyConfigured()
  const client = useMemo(
    () => (hasConfiguredApiKey ? getJulesClient() : null),
    [hasConfiguredApiKey],
  )
  const [filter, setFilter] = useState<SessionFilterValue>("all")
  const [search, setSearch] = useState("")
  const [groupByRepo, setGroupByRepo] = useState(false)
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null)
  const [isBulkMessageDialogOpen, setIsBulkMessageDialogOpen] = useState(false)
  const [bulkMessage, setBulkMessage] = useState("")
  const [extraSessions, setExtraSessions] = useState<Session[]>([])
  const [pagerToken, setPagerToken] = useState<string | undefined>(undefined)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const isMobile = useIsMobile()
  const [mounted, setMounted] = useState(false)

  const extraRef = useRef(extraSessions)
  const pagerRef = useRef(pagerToken)

  useEffect(() => {
    extraRef.current = extraSessions
    pagerRef.current = pagerToken
  }, [extraSessions, pagerToken])

  const { data, isLoading, isError, error, refetch } = useJulesSessionsCatalog(client, {
    refetchActiveMs: SESSIONS_LIST_REFETCH_MS_ACTIVE,
    refetchIdleMs: SESSIONS_LIST_REFETCH_MS_IDLE,
  })

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (isMobile && groupByRepo) {
      setGroupByRepo(false)
    }
  }, [isMobile, groupByRepo])

  useEffect(() => {
    if (!data) return
    setPagerToken((t) => (t === undefined ? data.nextPageToken : t))
  }, [data])

  const mergedSessions = useMemo(() => {
    const base = data?.sessions ?? []
    const ids = new Set<string>()
    for (const s of base) {
      ids.add(getSessionId(s))
    }
    const results = [...base]
    for (const s of extraSessions) {
      if (!ids.has(getSessionId(s))) {
        results.push(s)
      }
    }
    return results
  }, [data?.sessions, extraSessions])

  const deleteSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      if (!client) {
        throw new Error("Jules client is not available")
      }
      return client.deleteSession(`sessions/${sessionId}`)
    },
    onMutate: async (sessionId) => {
      await queryClient.cancelQueries({ queryKey: JULES_SESSIONS_CATALOG_QUERY_KEY })
      const previousCatalog = queryClient.getQueryData<JulesSessionsCatalogResult>(
        JULES_SESSIONS_CATALOG_QUERY_KEY,
      )
      const previousExtra = [...extraRef.current]
      const previousPager = pagerRef.current

      queryClient.setQueryData<JulesSessionsCatalogResult>(
        JULES_SESSIONS_CATALOG_QUERY_KEY,
        (old) => {
          if (!old) return old
          return {
            ...old,
            sessions: old.sessions.filter((s) => getSessionId(s) !== sessionId),
          }
        },
      )
      setExtraSessions((prev) => prev.filter((s) => getSessionId(s) !== sessionId))
      return { previousCatalog, previousExtra, previousPager }
    },
    onError: (_error, _sessionId, context) => {
      if (context?.previousCatalog) {
        queryClient.setQueryData(JULES_SESSIONS_CATALOG_QUERY_KEY, context.previousCatalog)
      }
      setExtraSessions(context?.previousExtra ?? [])
      setPagerToken(context?.previousPager)
    },
    onSettled: () => {
      setSessionToDelete(null)
      queryClient.invalidateQueries({ queryKey: JULES_SESSIONS_CATALOG_QUERY_KEY })
    },
  })

  const waitingForFeedbackSessions = useMemo(() => {
    const results = []
    for (const session of mergedSessions) {
      if (session.state === "AWAITING_USER_FEEDBACK") {
        results.push(session)
      }
    }
    return results
  }, [mergedSessions])

  const bulkMessageMutation = useMutation({
    mutationFn: async ({ message, sessionIds }: { message: string; sessionIds: string[] }) => {
      if (!client) {
        throw new Error("Jules client is not available")
      }

      const results = await Promise.allSettled(
        sessionIds.map((sessionId) => client.sendMessage(`sessions/${sessionId}`, message)),
      )

      let successCount = 0;
      for (const result of results) {
        if (result.status === "fulfilled") {
          successCount++;
        }
      }

      return {
        successCount,
        failureCount: results.length - successCount,
      }
    },
    onSuccess: ({ successCount, failureCount }) => {
      if (successCount > 0 && failureCount === 0) {
        toast.success("Messages sent", {
          description: `Sent your message to ${successCount} waiting session${successCount === 1 ? "" : "s"}.`,
        })
        setIsBulkMessageDialogOpen(false)
        setBulkMessage("")
        return
      }

      if (successCount > 0) {
        toast.warning("Some messages failed", {
          description: `Sent ${successCount}; ${failureCount} failed.`,
        })
        setIsBulkMessageDialogOpen(false)
        setBulkMessage("")
        return
      }

      toast.error("Messages not sent", {
        description: `Failed to send your message to ${failureCount} waiting session${failureCount === 1 ? "" : "s"}.`,
      })
    },
    onError: () => {
      toast.error("Messages not sent", {
        description: "Unable to reach Jules right now.",
      })
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: JULES_SESSIONS_CATALOG_QUERY_KEY })
    },
  })

  const searchableSessions: SearchableSession[] = useMemo(() => {
    return mergedSessions.map((session) => ({
      ...session,
      _searchIndex: (
        (session.title || "") +
        " " +
        (session.prompt || "") +
        " " +
        getRepoLabelForSession(session)
      ).toLowerCase(),
      _createTimeMs: Date.parse(session.createTime),
    }))
  }, [mergedSessions])

  const filteredSessions = useMemo(() => {
    const searchLower = search.toLowerCase()
    const results = []
    for (const session of searchableSessions) {
      const matchesFilter = matchesSessionFilter(session, filter)

      if (!matchesFilter) continue

      const matchesSearch = !searchLower || session._searchIndex.includes(searchLower)
      if (matchesSearch) {
        results.push(session)
      }
    }
    return results.sort(compareSessionsForTriage)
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
    for (const group of groups.values()) {
      group.sort(compareSessionsForTriage)
    }
    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (a === "Unknown repository") return 1
      if (b === "Unknown repository") return -1
      return a.localeCompare(b)
    })
  }, [filteredSessions, groupByRepo])

  const filterOptions = SESSION_FILTER_OPTIONS

  const errorMessage = error instanceof Error ? error.message : "Unknown error"

  const catalogSummary = useMemo(
    () => summarizeJulesSessionsForCatalog(mergedSessions),
    [mergedSessions],
  )
  const filterCounts = useMemo(
    () => getSessionFilterCounts(mergedSessions),
    [mergedSessions],
  )

  const needsFeedbackCount = filterCounts.needs_feedback
  const runningSessionsCount = filterCounts.running
  const failedSessionsCount = catalogSummary.failedCount

  const waitingForFeedbackCount = waitingForFeedbackSessions.length
  const trimmedBulkMessage = bulkMessage.trim()
  const noWaitingForFeedback = waitingForFeedbackCount === 0
  const showSessionsSkeleton =
    (hasConfiguredApiKey && !mounted) || (hasConfiguredApiKey && mounted && isLoading)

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
    if (!client || !pagerToken) return
    setIsLoadingMore(true)
    setLoadMoreError(null)
    try {
      const nextPage = await client.listSessions(SESSIONS_PAGE_SIZE, pagerToken)
      setExtraSessions((prev) => {
        const existingIds = new Set<string>()
        if (data?.sessions) {
          for (const s of data.sessions) {
            existingIds.add(getSessionId(s))
          }
        }
        for (const s of prev) {
          existingIds.add(getSessionId(s))
        }

        const dedupedNewSessions: typeof prev = []
        for (const session of nextPage.sessions || []) {
          if (!existingIds.has(getSessionId(session))) {
            dedupedNewSessions.push(session)
          }
        }
        return [...prev, ...dedupedNewSessions]
      })
      setPagerToken(nextPage.nextPageToken)
    } catch (err) {
      console.error("Failed to load more sessions:", err)
      setLoadMoreError("Unable to load more sessions.")
    } finally {
      setIsLoadingMore(false)
    }
  }

  return (
    <div className="flex flex-col gap-6" aria-busy={isLoading}>
      {!isLoading && mergedSessions.length > 0 ? (
        <OnboardingTour steps={sessionsTourSteps} storageKey="onboarding.sessions.v1" />
      ) : null}
      <PageHeader title="Sessions" eyebrow="Delivery">
        {noWaitingForFeedback ? (
          <Badge variant="secondary" className="h-9 gap-2 rounded-xl px-3 py-0 text-xs font-normal">
            <Send className="h-3.5 w-3.5 opacity-60" />
            No sessions awaiting feedback
          </Badge>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() => setIsBulkMessageDialogOpen(true)}
            disabled={bulkMessageMutation.isPending}
          >
            {bulkMessageMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : <Send className="mr-2 h-4 w-4" />}
            Message waiting for feedback
          </Button>
        )}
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
          runningSessionsCount={runningSessionsCount}
          needsFeedbackCount={needsFeedbackCount}
          failedSessionsCount={failedSessionsCount}
          completedSessionsCount={filterCounts.completed}
          isCatalogLoading={isLoading}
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
          {showSessionsSkeleton ? (
            <div className="space-y-3 p-2" aria-busy="true" aria-label="Loading sessions">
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
                getSessionPresentation={getSessionPresentation}
              />
            ) : mounted && isMobile ? (
              <SessionsMobileList
                sessions={filteredSessions}
                getRepoLabel={getRepoLabelForSession}
                onRequestDelete={setSessionToDelete}
                getSessionPresentation={getSessionPresentation}
              />
            ) : (
              <SessionsDesktopTable
                sessions={filteredSessions}
                getRepoLabel={getRepoLabelForSession}
                onRequestDelete={setSessionToDelete}
                getSessionPresentation={getSessionPresentation}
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
        visible={mergedSessions.length > 0 && Boolean(pagerToken)}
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
