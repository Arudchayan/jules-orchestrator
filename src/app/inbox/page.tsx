"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { AlertCircle, Columns3, List, Send, Sparkles } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useJulesApiKeyConfigured } from "@/hooks/use-jules-api-key"
import { JULES_SESSIONS_CATALOG_QUERY_KEY } from "@/hooks/use-jules-sessions-catalog"
import { getJulesClient } from "@/modules/jules-bridge"
import {
  INBOX_COLUMN_META,
  INBOX_COLUMNS,
  type InboxCard,
  type InboxColumn,
  type InboxView,
} from "@/modules/inbox"
import { buildStaleBanner, type StaleBanner } from "@/modules/inbox/degrade"
import {
  decodeInboxQueryToSavedView,
  encodeSavedViewToInboxQuery,
  loadTeamSpaces,
  loadSavedViews,
  upsertTeamSpace,
  upsertSavedView,
  type SavedView,
  type TeamSpace,
} from "@/modules/inbox/saved-views"
import { useInboxStream } from "@/modules/inbox/use-inbox-stream"

import { SessionsBulkMessageDialog } from "../sessions/components/sessions-bulk-message-dialog"

import { canBulkReply, repoLabelForCard } from "./components/inbox-card-row"
import { InboxKanbanColumn } from "./components/inbox-kanban-column"
import { InboxList } from "./components/inbox-list"
import { EmptyInboxState, NoApiKeyState } from "./components/inbox-states"
import { INBOX_CARDS_QUERY_KEY, useInboxCards } from "./hooks/use-inbox-cards"
import { useInboxKeyboard } from "./hooks/use-inbox-keyboard"
import { useInboxSelection } from "./hooks/use-inbox-selection"

function isInboxView(value: string | null): value is InboxView {
  return value === "list" || value === "kanban"
}

function isInboxColumn(value: string | null): value is InboxColumn {
  return INBOX_COLUMNS.includes(value as InboxColumn)
}

type OperatorEventType = "inbox_view" | "session_opened" | "bulk_reply"

type SyncStatusResponse = {
  cursor: {
    lastSuccessAt: string | null
  } | null
  lagSeconds: number | null
}

function normalizeColumnParam(value: string | null): InboxColumn | null {
  if (isInboxColumn(value)) return value
  if (value === "NeedsYou") return "needs_you"
  return null
}

function spaceIdFromName(name: string): string {
  return `space:${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "team"}`
}

function recordOperatorEvent(
  type: OperatorEventType,
  payload: Record<string, unknown>,
  sessionId?: string | null,
) {
  void fetch("/api/telemetry/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type,
      sessionId: sessionId ?? null,
      payload,
    }),
    keepalive: true,
  }).catch(() => {
    // Telemetry must never block inbox triage.
  })
}

export default function InboxPage() {
  const hasConfiguredApiKey = useJulesApiKeyConfigured()
  const client = useMemo(
    () => (hasConfiguredApiKey ? getJulesClient() : null),
    [hasConfiguredApiKey],
  )
  const {
    cards,
    isLoading,
    isError,
    error,
    refetch,
    hasSnapshotCards,
    allSnapshotCards,
    snapshotNextCursor,
    fetchNextPage,
    isLoadingMore,
    loadMoreError,
    resetExtraPages,
  } = useInboxCards({ hasConfiguredApiKey, client })
  const queryClient = useQueryClient()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { selectedIds, toggleSelected, selectOnly, selectMany, clearSelection } =
    useInboxSelection()
  const [bulkMessage, setBulkMessage] = useState("")
  const [isBulkMessageDialogOpen, setIsBulkMessageDialogOpen] = useState(false)
  const [savedViews, setSavedViews] = useState<SavedView[]>([])
  const [teamSpaces, setTeamSpaces] = useState<TeamSpace[]>([])
  const [activeSpaceId, setActiveSpaceId] = useState<string | null>(null)
  const [spaceName, setSpaceName] = useState("")
  const [claimOverridesById, setClaimOverridesById] = useState<Record<string, string>>({})
  const [staleBanner, setStaleBanner] = useState<StaleBanner | null>(null)
  useInboxStream({ enabled: hasConfiguredApiKey })

  const claimedByById = useMemo(() => {
    const seeded: Record<string, string> = {}
    for (const card of allSnapshotCards) {
      if (card.claimedBy) seeded[card.id] = card.claimedBy
    }
    return { ...seeded, ...claimOverridesById }
  }, [allSnapshotCards, claimOverridesById])

  const viewParam = searchParams.get("view")
  const columnParam = searchParams.get("column")
  const repoFilter = searchParams.get("repo")?.trim() || null
  const view: InboxView = isInboxView(viewParam) ? viewParam : "list"
  const columnFilter = normalizeColumnParam(columnParam)

  useEffect(() => {
    setSavedViews(loadSavedViews())
    setTeamSpaces(loadTeamSpaces())
  }, [])

  useEffect(() => {
    if (!hasConfiguredApiKey) return

    let cancelled = false
    async function loadSyncStatus() {
      const response = await fetch("/api/telemetry/sync-status", { cache: "no-store" })
      if (!response.ok) return
      const data = (await response.json()) as SyncStatusResponse
      const banner = buildStaleBanner({
        lastSuccessAt: data.cursor?.lastSuccessAt ?? null,
        maxLagMs: 15 * 60 * 1000,
      })
      if (!cancelled && banner) setStaleBanner(banner)
    }

    void loadSyncStatus().catch(() => {
      if (!cancelled) {
        setStaleBanner({
          stale: true,
          lagMs: null,
          message: "Jules data may be stale; sync status is unavailable.",
        })
      }
    })

    return () => {
      cancelled = true
    }
  }, [hasConfiguredApiKey])

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
      }),
    [],
  )

  const visibleCards = useMemo(
    () => {
      const activeSpace = teamSpaces.find((space) => space.id === activeSpaceId)
      const watchedColumns = new Set(
        activeSpace?.watches
          .map((watch) => {
            if (watch === "NeedsYou") return "needs_you"
            if (isInboxColumn(watch)) return watch
            return null
          })
          .filter((watch): watch is InboxColumn => Boolean(watch)) ?? [],
      )
      return cards.filter((card) => {
        if (columnFilter && card.column !== columnFilter) return false
        if (watchedColumns.size > 0 && !watchedColumns.has(card.column)) return false
        if (repoFilter && repoLabelForCard(card) !== repoFilter) return false
        if (
          activeSpace &&
          activeSpace.repoFilters.length > 0 &&
          !activeSpace.repoFilters.includes(repoLabelForCard(card))
        ) {
          return false
        }
        return true
      })
    },
    [activeSpaceId, cards, columnFilter, repoFilter, teamSpaces],
  )
  const visibleColumns = useMemo(
    () =>
      columnFilter
        ? INBOX_COLUMN_META.filter((column) => column.id === columnFilter)
        : INBOX_COLUMN_META,
    [columnFilter],
  )
  const needsReplyCount = useMemo(
    () => cards.filter((card) => canBulkReply(card.session)).length,
    [cards],
  )
  const failedCount = useMemo(
    () => cards.filter((card) => card.isFailed).length,
    [cards],
  )
  const selectedReplyableCards = useMemo(
    () =>
      cards.filter(
        (card) => selectedIds.has(card.id) && canBulkReply(card.session),
      ),
    [cards, selectedIds],
  )
  const visibleReplyableCards = useMemo(
    () => visibleCards.filter((card) => canBulkReply(card.session)),
    [visibleCards],
  )

  const visibleCardsByColumn = useMemo(() => {
    const grouped: Record<string, InboxCard[]> = {}
    for (const card of visibleCards) {
      if (!grouped[card.column]) {
        grouped[card.column] = []
      }
      grouped[card.column].push(card)
    }
    return grouped
  }, [visibleCards])

  const repoOptions = useMemo(() => {
    const uniqueRepos = new Set<string>()
    for (const card of cards) {
      const repo = repoLabelForCard(card)
      if (repo) {
        uniqueRepos.add(repo)
      }
    }
    return Array.from(uniqueRepos).sort()
  }, [cards])

  useEffect(() => {
    if (!hasConfiguredApiKey) return

    recordOperatorEvent("inbox_view", {
      view,
      column: columnFilter,
      repo: repoFilter,
      source: hasSnapshotCards ? "snapshot" : "live",
      visibleCount: visibleCards.length,
    })
  }, [columnFilter, hasConfiguredApiKey, hasSnapshotCards, repoFilter, view, visibleCards.length])

  const updateUrl = (next: { view?: InboxView; column?: InboxColumn | null; repo?: string | null }) => {
    const params = new URLSearchParams(searchParams.toString())
    const nextView = next.view ?? view
    if (nextView === "list") {
      params.delete("view")
    } else {
      params.set("view", nextView)
    }

    if ("column" in next) {
      if (next.column) {
        params.set("column", next.column)
      } else {
        params.delete("column")
      }
    }

    if ("repo" in next) {
      if (next.repo) {
        params.set("repo", next.repo)
      } else {
        params.delete("repo")
      }
    }

    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  const saveCurrentRepoView = () => {
    if (!repoFilter) return

    const savedView = decodeInboxQueryToSavedView(searchParams, {
      id: `repo:${repoFilter}`,
      name: `Repo: ${repoFilter}`,
    })
    setSavedViews(upsertSavedView(savedView))
    toast.success("Repo view saved", {
      description: `${repoFilter} is available from saved views.`,
    })
  }

  const applySavedView = (savedView: SavedView) => {
    const query = encodeSavedViewToInboxQuery(savedView)
    setActiveSpaceId(null)
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  const saveCurrentTeamSpace = () => {
    const repos = repoFilter ? [repoFilter] : repoOptions
    if (repos.length === 0) return
    const name = spaceName.trim() || (repoFilter ? `Space: ${repoFilter}` : "All repos space")
    const space: TeamSpace = {
      id: spaceIdFromName(name),
      name,
      repoFilters: repos,
      watches: columnFilter ? [columnFilter] : ["NeedsYou", "failed", "review"],
    }
    const next = upsertTeamSpace(space)
    setTeamSpaces(next)
    setActiveSpaceId(space.id)
    setSpaceName("")
    toast.success("Team space saved", {
      description: `${name} is stored locally for this browser.`,
    })
  }

  const selectVisibleReplyable = () => {
    selectMany(visibleReplyableCards.map((card) => card.id))
  }

  const bulkMessageMutation = useMutation({
    mutationFn: async ({ message, sessionIds }: { message: string; sessionIds: string[] }) => {
      const response = await fetch("/api/inbox/bulk-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardIds: sessionIds, body: message }),
      })
      const data = (await response.json().catch(() => ({}))) as {
        error?: string
        deniedIds?: string[]
        successCount?: number
        failureCount?: number
      }
      if (!response.ok) {
        if (response.status === 403 && data.deniedIds?.length) {
          throw new Error(
            `Not authorized for ${data.deniedIds.length} session${data.deniedIds.length === 1 ? "" : "s"}.`,
          )
        }
        throw new Error(data.error ?? "Unable to send bulk replies.")
      }
      return {
        successCount: data.successCount ?? 0,
        failureCount: data.failureCount ?? 0,
      }
    },
    onSuccess: ({ successCount, failureCount }) => {
      if (successCount > 0 && failureCount === 0) {
        toast.success("Replies sent", {
          description: `Sent your reply to ${successCount} session${successCount === 1 ? "" : "s"}.`,
        })
      } else if (successCount > 0) {
        toast.warning("Some replies failed", {
          description: `Sent ${successCount}; ${failureCount} failed.`,
        })
      } else {
        toast.error("Replies not sent", {
          description: `Failed to send your reply to ${failureCount} session${failureCount === 1 ? "" : "s"}.`,
        })
      }

      if (successCount > 0) {
        setIsBulkMessageDialogOpen(false)
        setBulkMessage("")
        clearSelection()
      }
    },
    onError: () => {
      toast.error("Replies not sent", {
        description: "Unable to reach Jules right now.",
      })
    },
    onSettled: () => {
      resetExtraPages()
      queryClient.invalidateQueries({ queryKey: JULES_SESSIONS_CATALOG_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: INBOX_CARDS_QUERY_KEY })
    },
  })

  const claimMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const response = await fetch("/api/inbox/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) {
        throw new Error(data.error ?? "Unable to claim session.")
      }
      return sessionId
    },
    onSuccess: (sessionId) => {
      setClaimOverridesById((current) => ({ ...current, [sessionId]: "Claimed by you" }))
      toast.success("Session claimed", {
        description: "Your presence is now visible on the inbox card.",
      })
    },
    onError: (error) => {
      toast.error("Session not claimed", {
        description: error instanceof Error ? error.message : "Unable to claim session.",
      })
    },
  })

  const trimmedBulkMessage = bulkMessage.trim()
  const selectedReplyCount = selectedReplyableCards.length
  const errorMessage = error instanceof Error ? error.message : "Unknown error"

  const handleBulkDialogOpenChange = (open: boolean) => {
    if (bulkMessageMutation.isPending) return
    setIsBulkMessageDialogOpen(open)
    if (!open) setBulkMessage("")
  }

  const handleBulkMessageSubmit = () => {
    if (!trimmedBulkMessage || selectedReplyCount === 0) return
    bulkMessageMutation.mutate({
      message: trimmedBulkMessage,
      sessionIds: selectedReplyableCards.map((card) => card.id),
    })
  }

  const openCard = useCallback(
    (id: string, source: "row" | "hover_action" = "row") => {
      recordOperatorEvent("session_opened", { source, target: "detail" }, id)
      router.push(`/sessions/${id}`)
    },
    [router],
  )

  const replyToCard = (id: string) => {
    selectOnly(id)
    setIsBulkMessageDialogOpen(true)
  }

  const openJulesCard = (id: string) => {
    recordOperatorEvent("session_opened", { source: "hover_action", target: "jules" }, id)
  }

  const claimCard = (id: string) => {
    claimMutation.mutate(id)
  }

  const prefetchCard = useCallback(
    (id: string) => {
      if (!client) return

      void queryClient.prefetchQuery({
        queryKey: ["session", id],
        queryFn: () => client.getSession(`sessions/${id}`),
        staleTime: 5000,
      })
    },
    [client, queryClient],
  )

  const nextNeedsYouId = visibleReplyableCards[0]?.id
  useEffect(() => {
    if (!nextNeedsYouId) return
    prefetchCard(nextNeedsYouId)
  }, [nextNeedsYouId, prefetchCard])

  const visibleCardIds = useMemo(() => visibleCards.map((card) => card.id), [visibleCards])
  const { activeCardId } = useInboxKeyboard({
    enabled: hasConfiguredApiKey,
    cardIds: visibleCardIds,
    dialogOpen: isBulkMessageDialogOpen,
    onOpenCard: openCard,
    onToggleSelect: (id) => toggleSelected(id, !selectedIds.has(id)),
    onClearSelection: clearSelection,
  })

  if (!hasConfiguredApiKey) {
    return <NoApiKeyState />
  }

  return (
    <div className="ops-dense flex flex-col gap-[var(--ops-density-gap)]" aria-busy={isLoading}>
      <PageHeader title="Inbox" eyebrow="Command Center">
        <Badge variant="secondary" className="h-9 gap-2 rounded-xl px-3 py-0 text-xs font-normal">
          <Send className="h-3.5 w-3.5 opacity-60" />
          <span>Needs reply</span>
          <span className="font-semibold text-foreground">{needsReplyCount}</span>
        </Badge>
        <Badge variant={failedCount > 0 ? "destructive" : "secondary"} className="h-9 gap-2 rounded-xl px-3 py-0 text-xs font-normal">
          <AlertCircle className="h-3.5 w-3.5 opacity-70" />
          <span>Failed</span>
          <span className="font-semibold">{failedCount}</span>
        </Badge>
        <Button asChild size="sm" className="rounded-xl">
          <Link href="/sessions/new">
            <Sparkles className="mr-2 h-4 w-4" />
            New Session
          </Link>
        </Button>
      </PageHeader>

      {isError ? (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-destructive">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4" />
            Error loading inbox
          </div>
          <p className="mt-1 text-sm opacity-90">{errorMessage}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : null}

      {staleBanner ? (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/25 dark:text-amber-100">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4" />
            Sync degradation
          </div>
          <p className="mt-1 opacity-90">{staleBanner.message}</p>
        </div>
      ) : null}

      <section className="rounded-[1.75rem] border border-border/70 bg-card/85 p-4 shadow-token-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <Button
              variant={view === "list" ? "default" : "outline"}
              size="sm"
              className="rounded-xl"
              onClick={() => updateUrl({ view: "list" })}
            >
              <List className="mr-2 h-4 w-4" />
              List
            </Button>
            <Button
              variant={view === "kanban" ? "default" : "outline"}
              size="sm"
              className="rounded-xl"
              onClick={() => updateUrl({ view: "kanban" })}
            >
              <Columns3 className="mr-2 h-4 w-4" />
              Kanban
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant={!columnFilter ? "default" : "outline"}
              size="sm"
              className="rounded-xl"
              onClick={() => updateUrl({ column: null })}
            >
              All
            </Button>
            {INBOX_COLUMN_META.map((column) => (
              <Button
                key={column.id}
                variant={columnFilter === column.id ? "default" : "outline"}
                size="sm"
                className="rounded-xl"
                onClick={() => updateUrl({ column: column.id })}
              >
                {column.label}
              </Button>
            ))}
          </div>
        </div>

        {repoOptions.length > 0 ? (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-border/70 bg-background/60 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="ui-label-caps mr-1 text-[0.65rem] text-muted-foreground">
                Repo group
              </span>
              <Button
                variant={!repoFilter ? "default" : "outline"}
                size="sm"
                className="rounded-xl"
                onClick={() => updateUrl({ repo: null })}
              >
                All repos
              </Button>
              {repoOptions.map((repo) => (
                <Button
                  key={repo}
                  variant={repoFilter === repo ? "default" : "outline"}
                  size="sm"
                  className="rounded-xl"
                  onClick={() => updateUrl({ repo })}
                >
                  {repo}
                </Button>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                onClick={saveCurrentRepoView}
                disabled={!repoFilter}
              >
                Save repo view
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="ui-label-caps mr-1 text-[0.65rem] text-muted-foreground">
                Team spaces
              </span>
              <input
                aria-label="Team space name"
                value={spaceName}
                onChange={(event) => setSpaceName(event.target.value)}
                placeholder="Space name"
                className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs"
              />
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                onClick={saveCurrentTeamSpace}
                disabled={repoOptions.length === 0}
              >
                Save team space
              </Button>
              {teamSpaces.length > 0 ? (
                <Button
                  variant={!activeSpaceId ? "default" : "outline"}
                  size="sm"
                  className="rounded-xl"
                  onClick={() => setActiveSpaceId(null)}
                >
                  All spaces
                </Button>
              ) : null}
              {teamSpaces.map((space) => (
                <Button
                  key={space.id}
                  variant={activeSpaceId === space.id ? "default" : "outline"}
                  size="sm"
                  className="rounded-xl"
                  onClick={() => {
                    setActiveSpaceId(space.id)
                    if (space.repoFilters.length === 1) updateUrl({ repo: space.repoFilters[0] })
                    if (space.repoFilters.length !== 1 && repoFilter) updateUrl({ repo: null })
                  }}
                >
                  {space.name}
                  <span className="ml-1 text-[10px] opacity-70">({space.repoFilters.length})</span>
                </Button>
              ))}
            </div>
            {savedViews.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="ui-label-caps mr-1 text-[0.65rem] text-muted-foreground">
                  Saved
                </span>
                {savedViews.map((savedView) => (
                  <Button
                    key={savedView.id}
                    variant="ghost"
                    size="sm"
                    className="h-8 rounded-lg px-2.5 text-xs"
                    onClick={() => applySavedView(savedView)}
                  >
                    {savedView.name}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-border/70 bg-background/60 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {selectedReplyCount > 0
              ? `${selectedReplyCount} selected for bulk reply`
              : "Select NeedsYou sessions to reply in bulk."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={selectVisibleReplyable}
              disabled={visibleReplyableCards.length === 0}
            >
              Select visible NeedsYou
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={clearSelection}
              disabled={selectedIds.size === 0}
            >
              Clear
            </Button>
            <Button
              size="sm"
              className="rounded-xl"
              disabled={selectedReplyCount === 0 || bulkMessageMutation.isPending}
              onClick={() => setIsBulkMessageDialogOpen(true)}
            >
              {bulkMessageMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : <Send className="mr-2 h-4 w-4" />}
              Bulk reply
            </Button>
          </div>
        </div>
      </section>

      <section>
        {isLoading ? (
          <div className="space-y-3 rounded-[1.75rem] border border-border/70 bg-card/85 p-4 shadow-token-sm" aria-label="Loading inbox">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-24 rounded-2xl" />
            ))}
          </div>
        ) : visibleCards.length === 0 ? (
          <EmptyInboxState
            hasFilter={Boolean(columnFilter || repoFilter)}
            onClearFilter={() => updateUrl({ column: null, repo: null })}
          />
        ) : view === "kanban" ? (
          <div className="grid gap-4 xl:grid-cols-4">
            {visibleColumns.map((column) => (
              <InboxKanbanColumn
                key={column.id}
                column={column}
                cards={visibleCardsByColumn[column.id] || []}
                dateFormatter={dateFormatter}
                selectedIds={selectedIds}
                onToggleSelected={toggleSelected}
                onOpenCard={(id) => openCard(id)}
                onReplyCard={replyToCard}
                onOpenJulesCard={openJulesCard}
                onClaimCard={claimCard}
                onPrefetchCard={prefetchCard}
                claimedByById={claimedByById}
                activeCardId={activeCardId}
              />
            ))}
          </div>
        ) : (
          <InboxList
            cards={visibleCards}
            dateFormatter={dateFormatter}
            selectedIds={selectedIds}
            onToggleSelected={toggleSelected}
            onOpenCard={(id) => openCard(id)}
            onReplyCard={replyToCard}
            onOpenJulesCard={openJulesCard}
            onClaimCard={claimCard}
            onPrefetchCard={prefetchCard}
            claimedByById={claimedByById}
            activeCardId={activeCardId}
          />
        )}
      </section>

      {hasSnapshotCards && snapshotNextCursor ? (
        <div className="flex flex-col items-center gap-2 py-2">
          {loadMoreError ? (
            <p role="alert" className="text-sm text-destructive">
              {loadMoreError}
            </p>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() => void fetchNextPage()}
            disabled={isLoadingMore}
          >
            {isLoadingMore ? <Spinner className="mr-2 h-4 w-4" /> : null}
            {isLoadingMore ? "Loading more…" : `Load more (${allSnapshotCards.length}+)`}
          </Button>
        </div>
      ) : null}

      <SessionsBulkMessageDialog
        open={isBulkMessageDialogOpen}
        onOpenChange={handleBulkDialogOpenChange}
        waitingForFeedbackCount={selectedReplyCount}
        bulkMessage={bulkMessage}
        onBulkMessageChange={setBulkMessage}
        trimmedBulkMessage={trimmedBulkMessage}
        isPending={bulkMessageMutation.isPending}
        onSubmit={handleBulkMessageSubmit}
      />
    </div>
  )
}
