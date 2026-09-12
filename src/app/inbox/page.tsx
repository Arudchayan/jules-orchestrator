"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useVirtualizer } from "@tanstack/react-virtual"
import { AlertCircle, Columns3, ExternalLink, Inbox, List, MessageSquare, Send, Sparkles, UserCheck } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
import { SessionStatus } from "@/components/session-status"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useJulesApiKeyConfigured } from "@/hooks/use-jules-api-key"
import {
  JULES_SESSIONS_CATALOG_QUERY_KEY,
  useJulesSessionsCatalog,
} from "@/hooks/use-jules-sessions-catalog"
import { getJulesClient, type Session } from "@/modules/jules-bridge"
import {
  INBOX_COLUMN_META,
  INBOX_COLUMNS,
  sortInboxCards,
  type InboxCard,
  type InboxColumn,
  type InboxView,
} from "@/modules/inbox"
import { buildStaleBanner, type StaleBanner } from "@/modules/inbox/degrade"
import { INBOX_CARD_QUERY_POLICY } from "@/modules/inbox/query-policy"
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
import type { TelemetryInboxCard } from "@/modules/telemetry/types"

import { SessionsBulkMessageDialog } from "../sessions/components/sessions-bulk-message-dialog"
import { getRepoLabelForSession } from "../sessions/components/sessions-get-repo-label"

const INBOX_COLUMN_LABEL_MAP: Record<string, string> = Object.fromEntries(
  INBOX_COLUMN_META.map((c) => [c.id, c.label])
)

function isInboxView(value: string | null): value is InboxView {
  return value === "list" || value === "kanban"
}

function isInboxColumn(value: string | null): value is InboxColumn {
  return INBOX_COLUMNS.includes(value as InboxColumn)
}

const INBOX_CARDS_QUERY_KEY = ["inbox", "cards"] as const

const SESSION_STATES = [
  "STATE_UNSPECIFIED",
  "QUEUED",
  "PLANNING",
  "AWAITING_PLAN_APPROVAL",
  "AWAITING_USER_FEEDBACK",
  "IN_PROGRESS",
  "PAUSED",
  "COMPLETED",
  "FAILED",
] as const

type InboxCardsResponse = {
  ok: boolean
  configured: boolean
  snapshotAvailable: boolean
  cards: TelemetryInboxCard[]
  nextCursor?: string | null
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

function canBulkReply(session: Pick<Session, "state">): boolean {
  return session.state === "AWAITING_USER_FEEDBACK" || session.state === "AWAITING_PLAN_APPROVAL"
}

function sessionTitle(card: InboxCard): string {
  return card.session.title?.trim() || `Session ${card.id}`
}

function isSessionState(value: string): value is Session["state"] {
  return SESSION_STATES.includes(value as Session["state"])
}

function dateStringFromMs(value: number): string {
  return value > 0 ? new Date(value).toISOString() : new Date(0).toISOString()
}

function sessionFromTelemetryCard(card: TelemetryInboxCard): Session {
  const updateTime = dateStringFromMs(card.updatedAtMs)
  return {
    id: card.id,
    name: `sessions/${card.id}`,
    title: card.title,
    prompt: card.prompt,
    state: isSessionState(card.state) ? card.state : "STATE_UNSPECIFIED",
    url: card.url ?? `/sessions/${card.id}`,
    createTime: updateTime,
    updateTime,
    sourceContext: card.source ? { source: card.source } : undefined,
  }
}

function inboxCardFromTelemetry(card: TelemetryInboxCard): InboxCard {
  return {
    id: card.id,
    session: sessionFromTelemetryCard(card),
    column: card.column,
    hasPullRequest: card.hasPullRequest,
    isFailed: card.isFailed,
    isStuck: card.isStuck,
    triageScore: card.triageScore,
    updatedAtMs: card.updatedAtMs,
  }
}

function repoLabelForCard(card: InboxCard): string {
  return getRepoLabelForSession(card.session)
}

function spaceIdFromName(name: string): string {
  return `space:${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "team"}`
}

export const INBOX_CARDS_PAGE_LIMIT = 50

export async function fetchInboxCards(cursor?: string | null): Promise<InboxCardsResponse> {
  const params = new URLSearchParams({ limit: String(INBOX_CARDS_PAGE_LIMIT) })
  if (cursor) params.set("cursor", cursor)
  const response = await fetch(`/api/inbox/cards?${params.toString()}`)
  if (!response.ok) {
    throw new Error("Failed to fetch inbox snapshot cards")
  }
  return response.json() as Promise<InboxCardsResponse>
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

function NoApiKeyState() {
  return (
    <div className="mx-auto flex min-h-[54vh] max-w-2xl flex-col items-center justify-center rounded-[2rem] border border-border/70 bg-card-gradient p-8 text-center shadow-token-sm">
      <div className="rounded-2xl border border-border/80 bg-muted/60 p-4 shadow-token-sm">
        <AlertCircle className="h-10 w-10 text-muted-foreground" />
      </div>
      <div className="mt-6 space-y-3">
        <span className="ui-label-caps inline-flex items-center rounded-full border border-border/70 bg-muted/55 px-3 py-1 tracking-[0.18em] text-muted-foreground">
          Setup required
        </span>
        <h1 className="text-3xl font-semibold tracking-tight">Connect Jules to open Inbox</h1>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          Add your Jules API key once, then triage sessions from this shared inbox.
        </p>
      </div>
      <Button asChild size="lg" className="mt-8 rounded-xl px-6">
        <Link href="/setup">Set up Jules API key</Link>
      </Button>
    </div>
  )
}

function EmptyInboxState({
  hasFilter,
  onClearFilter,
  isError,
  errorMessage,
  onRetry,
}: {
  hasFilter: boolean
  onClearFilter: () => void
  isError?: boolean
  errorMessage?: string
  onRetry?: () => void
}) {
  if (isError) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Inbox failed to load"
        description={errorMessage || "Unable to load inbox."}
        action={
          onRetry ? (
            <Button variant="outline" className="rounded-xl" onClick={onRetry}>
              Retry
            </Button>
          ) : undefined
        }
      />
    )
  }
  return (
    <EmptyState
      icon={Inbox}
      title={hasFilter ? "No sessions match this view" : "Inbox is clear"}
      description={
        hasFilter
          ? "Clear filters or switch team spaces to widen the queue."
          : "1. Connect Jules. 2. Add Slack or repo webhooks. 3. Save a team space for the repos you watch."
      }
      action={
        hasFilter ? (
          <Button variant="outline" className="rounded-xl" onClick={onClearFilter}>
            Show all columns
          </Button>
        ) : undefined
      }
    />
  )
}

function InboxCardRow({
  card,
  dateFormatter,
  selected,
  selectable,
  onToggleSelected,
  onOpen,
  onReply,
  onOpenJules,
  onClaim,
  onPrefetch,
  claimedBy,
}: {
  card: InboxCard
  dateFormatter: Intl.DateTimeFormat
  selected: boolean
  selectable: boolean
  onToggleSelected: (checked: boolean) => void
  onOpen: () => void
  onReply: () => void
  onOpenJules: () => void
  onClaim: () => void
  onPrefetch: () => void
  claimedBy?: string
}) {
  const title = sessionTitle(card)
  const touchStartX = useRef<number | null>(null)

  return (
    <article
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null
      }}
      onTouchEnd={(event) => {
        const startX = touchStartX.current
        touchStartX.current = null
        if (startX === null) return
        const deltaX = (event.changedTouches[0]?.clientX ?? startX) - startX
        if (Math.abs(deltaX) < 64) return
        if (deltaX < 0 && selectable) {
          onReply()
        } else if (deltaX > 0 && card.session.url) {
          onOpenJules()
          window.open(card.session.url, "_blank", "noopener,noreferrer")
        }
      }}
      className={`group grid touch-pan-y gap-3 rounded-2xl border border-border/70 bg-background/82 p-4 shadow-token-sm card-hover-lift hover:bg-muted/35 md:grid-cols-[auto_minmax(0,1fr)_auto] ${
        card.isFailed
          ? "border-l-2 border-l-destructive"
          : card.isStuck
            ? "border-l-2 border-l-warning"
            : ""
      }`}
      data-mobile-swipe-actions="reply-open-jules"
    >
      <div className="flex items-start gap-3">
        {selectable ? (
          <input
            type="checkbox"
            aria-label={`Select ${title}`}
            checked={selected}
            onChange={(event) => onToggleSelected(event.target.checked)}
            className="mt-1 h-4 w-4 min-h-[44px] min-w-[44px] rounded border-border"
          />
        ) : (
          <span className="mt-1 h-4 w-4" aria-hidden />
        )}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpen}
              onMouseEnter={onPrefetch}
              onFocus={onPrefetch}
              aria-label={`Open ${title}`}
              className="truncate text-left text-sm font-semibold text-foreground hover:underline"
            >
              {title}
            </button>
            {card.isFailed ? (
              <Badge variant="destructive" className="rounded-full">
                Failed
              </Badge>
            ) : null}
            {card.hasPullRequest ? (
              <Badge variant="outline" className="rounded-full border-primary/30 text-primary">
                PR
              </Badge>
            ) : null}
            {card.isStuck ? (
              <Badge variant="outline" className="rounded-full border-amber-400/70 text-amber-700 dark:text-amber-300">
                Stuck
              </Badge>
            ) : null}
            {claimedBy ? (
              <Badge variant="outline" className="rounded-full border-emerald-400/70 text-emerald-700 dark:text-emerald-300">
                <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {claimedBy}
              </Badge>
            ) : null}
          </div>
          <p className="line-clamp-2 text-sm text-muted-foreground">{card.session.prompt}</p>
          <p className="text-[11px] text-muted-foreground md:hidden">
            Swipe left to reply; swipe right to open Jules.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 md:items-end">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground md:justify-end">
          <SessionStatus state={card.session.state} />
          <span className="rounded-full border border-border/70 bg-muted/45 px-2.5 py-1">
            {INBOX_COLUMN_LABEL_MAP[card.column]}
          </span>
          <span className="rounded-full border border-border/70 bg-muted/45 px-2.5 py-1">
            {repoLabelForCard(card)}
          </span>
          <span>{dateFormatter.format(card.updatedAtMs)}</span>
        </div>
        <div className="flex flex-wrap gap-2 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          {selectable ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-8 min-h-[44px] min-w-[44px] rounded-lg px-2.5 text-xs"
              aria-label={`Reply to ${title}`}
              onClick={onReply}
            >
              <MessageSquare className="mr-1.5 h-3.5 w-3.5" />
              Reply
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 min-h-[44px] min-w-[44px] rounded-lg px-2.5 text-xs"
            aria-label={`Open ${title} details`}
            onClick={onOpen}
          >
            Open
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 min-h-[44px] min-w-[44px] rounded-lg px-2.5 text-xs"
            aria-label={`Claim ${title}`}
            onClick={onClaim}
          >
            <UserCheck className="mr-1.5 h-3.5 w-3.5" />
            Claim
          </Button>
          <a
            href={card.session.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-background px-2.5 text-xs font-medium shadow-sm transition-colors hover:bg-muted"
            aria-label={`Open ${title} in Jules`}
            onClick={onOpenJules}
          >
            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
            Open Jules
          </a>
        </div>
      </div>
    </article>
  )
}

function InboxKanbanColumn({
  column,
  cards,
  dateFormatter,
  selectedIds,
  onToggleSelected,
  onOpenCard,
  onReplyCard,
  onOpenJulesCard,
  onClaimCard,
  onPrefetchCard,
  claimedByById,
}: {
  column: (typeof INBOX_COLUMN_META)[number]
  cards: InboxCard[]
  dateFormatter: Intl.DateTimeFormat
  selectedIds: Set<string>
  onToggleSelected: (id: string, checked: boolean) => void
  onOpenCard: (id: string) => void
  onReplyCard: (id: string) => void
  onOpenJulesCard: (id: string) => void
  onClaimCard: (id: string) => void
  onPrefetchCard: (id: string) => void
  claimedByById: Record<string, string>
}) {
  const parentRef = useRef<HTMLDivElement>(null)
  const shouldVirtualize = cards.length > 50
  const rowVirtualizer = useVirtualizer({
    count: cards.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 148,
    overscan: 6,
    enabled: shouldVirtualize,
  })

  const renderCard = (card: InboxCard) => (
    <InboxCardRow
      key={card.id}
      card={card}
      dateFormatter={dateFormatter}
      selected={selectedIds.has(card.id)}
      selectable={canBulkReply(card.session)}
      onToggleSelected={(checked) => onToggleSelected(card.id, checked)}
      onOpen={() => onOpenCard(card.id)}
      onReply={() => onReplyCard(card.id)}
      onOpenJules={() => onOpenJulesCard(card.id)}
      onClaim={() => onClaimCard(card.id)}
      onPrefetch={() => onPrefetchCard(card.id)}
      claimedBy={claimedByById[card.id]}
    />
  )

  return (
    <section className="min-w-0 rounded-[1.5rem] border border-border/70 bg-card/80 p-3 shadow-token-sm">
      <div className="mb-3 flex items-start justify-between gap-3 px-1">
        <div>
          <h2 className="text-sm font-semibold">{column.label}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{column.description}</p>
        </div>
        <Badge variant="secondary" className="rounded-full">
          {cards.length}
        </Badge>
      </div>

      <div
        ref={parentRef}
        className={shouldVirtualize ? "max-h-[70vh] overflow-auto" : "space-y-3"}
        data-virtualized={shouldVirtualize ? "true" : undefined}
      >
        {cards.length > 0 ? (
          shouldVirtualize ? (
            <div className="relative" style={{ height: `${rowVirtualizer.getTotalSize()}px` }}>
              {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                const card = cards[virtualRow.index]
                if (!card) return null
                return (
                  <div
                    key={card.id}
                    className="absolute left-0 w-full"
                    style={{
                      height: `${virtualRow.size}px`,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    {renderCard(card)}
                  </div>
                )
              })}
            </div>
          ) : (
            cards.map(renderCard)
          )
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 bg-muted/15 p-4 text-center text-xs text-muted-foreground">
            No sessions
          </div>
        )}
      </div>
    </section>
  )
}

function InboxList({
  cards,
  dateFormatter,
  selectedIds,
  onToggleSelected,
  onOpenCard,
  onReplyCard,
  onOpenJulesCard,
  onClaimCard,
  onPrefetchCard,
  claimedByById,
}: {
  cards: InboxCard[]
  dateFormatter: Intl.DateTimeFormat
  selectedIds: Set<string>
  onToggleSelected: (id: string, checked: boolean) => void
  onOpenCard: (id: string) => void
  onReplyCard: (id: string) => void
  onOpenJulesCard: (id: string) => void
  onClaimCard: (id: string) => void
  onPrefetchCard: (id: string) => void
  claimedByById: Record<string, string>
}) {
  const parentRef = useRef<HTMLDivElement>(null)
  const shouldVirtualize = cards.length > 100
  const rowVirtualizer = useVirtualizer({
    count: cards.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 116,
    overscan: 8,
    enabled: shouldVirtualize,
  })

  const renderRow = (card: InboxCard) => (
    <InboxCardRow
      key={card.id}
      card={card}
      dateFormatter={dateFormatter}
      selected={selectedIds.has(card.id)}
      selectable={canBulkReply(card.session)}
      onToggleSelected={(checked) => onToggleSelected(card.id, checked)}
      onOpen={() => onOpenCard(card.id)}
      onReply={() => onReplyCard(card.id)}
      onOpenJules={() => onOpenJulesCard(card.id)}
      onClaim={() => onClaimCard(card.id)}
      onPrefetch={() => onPrefetchCard(card.id)}
      claimedBy={claimedByById[card.id]}
    />
  )

  if (!shouldVirtualize) {
    return (
      <div className="space-y-3 rounded-[1.75rem] border border-border/70 bg-card/85 p-3 shadow-token-sm">
        {cards.map(renderRow)}
      </div>
    )
  }

  return (
    <div
      ref={parentRef}
      className="h-[70vh] overflow-auto rounded-[1.75rem] border border-border/70 bg-card/85 p-3 shadow-token-sm"
      data-virtualized="true"
    >
      <div
        className="relative"
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
        }}
      >
        {rowVirtualizer.getVirtualItems().map((virtualRow) => {
          const card = cards[virtualRow.index]
          if (!card) return null

          return (
            <div
              key={card.id}
              className="absolute left-0 w-full"
              style={{
                height: `${virtualRow.size}px`,
                transform: `translateY(${virtualRow.start}px)`,
              }}
            >
              {renderRow(card)}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function InboxPage() {
  const hasConfiguredApiKey = useJulesApiKeyConfigured()
  const client = useMemo(
    () => (hasConfiguredApiKey ? getJulesClient() : null),
    [hasConfiguredApiKey],
  )
  const snapshotCardsQuery = useQuery({
    queryKey: INBOX_CARDS_QUERY_KEY,
    queryFn: () => fetchInboxCards(),
    enabled: hasConfiguredApiKey,
    ...INBOX_CARD_QUERY_POLICY,
  })
  const hasSnapshotCards = Boolean(
    snapshotCardsQuery.data?.snapshotAvailable && snapshotCardsQuery.data.cards.length > 0,
  )
  const liveCatalogEnabled = hasConfiguredApiKey && !hasSnapshotCards
  const {
    data,
    isLoading: isLiveLoading,
    isError,
    error,
    refetch,
  } = useJulesSessionsCatalog(client, {
    enabled: liveCatalogEnabled,
    ...INBOX_CARD_QUERY_POLICY,
  })
  const queryClient = useQueryClient()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkMessage, setBulkMessage] = useState("")
  const [isBulkMessageDialogOpen, setIsBulkMessageDialogOpen] = useState(false)
  const [savedViews, setSavedViews] = useState<SavedView[]>([])
  const [teamSpaces, setTeamSpaces] = useState<TeamSpace[]>([])
  const [activeSpaceId, setActiveSpaceId] = useState<string | null>(null)
  const [spaceName, setSpaceName] = useState("")
  const [claimOverridesById, setClaimOverridesById] = useState<Record<string, string>>({})
  const [staleBanner, setStaleBanner] = useState<StaleBanner | null>(null)
  const [extraPages, setExtraPages] = useState<InboxCardsResponse[]>([])
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  useInboxStream({ enabled: hasConfiguredApiKey })

  const allSnapshotCards = useMemo(() => {
    const seen = new Map<string, TelemetryInboxCard>()
    const pages = snapshotCardsQuery.data ? [snapshotCardsQuery.data, ...extraPages] : extraPages
    for (const page of pages) {
      for (const card of page?.cards ?? []) {
        if (!seen.has(card.id)) seen.set(card.id, card)
      }
    }
    return [...seen.values()]
  }, [snapshotCardsQuery.data, extraPages])

  const snapshotNextCursor =
    extraPages.length > 0
      ? (extraPages[extraPages.length - 1]?.nextCursor ?? null)
      : (snapshotCardsQuery.data?.nextCursor ?? null)

  const fetchNextPage = useCallback(async () => {
    const cursor =
      extraPages.length > 0
        ? extraPages[extraPages.length - 1]?.nextCursor
        : snapshotCardsQuery.data?.nextCursor
    if (!cursor || isLoadingMore) return
    setIsLoadingMore(true)
    setLoadMoreError(null)
    try {
      const next = await fetchInboxCards(cursor)
      setExtraPages((prev) => [...prev, next])
    } catch (error) {
      setLoadMoreError(error instanceof Error ? error.message : "Unable to load more sessions.")
    } finally {
      setIsLoadingMore(false)
    }
  }, [extraPages, snapshotCardsQuery.data?.nextCursor, isLoadingMore])

  useEffect(() => {
    setExtraPages([])
    setLoadMoreError(null)
  }, [snapshotCardsQuery.dataUpdatedAt])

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

  const cards = useMemo(() => {
    if (hasSnapshotCards) {
      return allSnapshotCards
        .map(inboxCardFromTelemetry)
        .sort((a, b) => {
          const scoreDelta = (b.triageScore ?? 0) - (a.triageScore ?? 0)
          if (scoreDelta !== 0) return scoreDelta
          const timeDelta = b.updatedAtMs - a.updatedAtMs
          if (timeDelta !== 0) return timeDelta
          return a.id.localeCompare(b.id)
        })
    }

    return sortInboxCards(data?.sessions ?? [])
  }, [data?.sessions, hasSnapshotCards, allSnapshotCards])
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
  const isLoading =
    cards.length === 0 && (snapshotCardsQuery.isLoading || (!hasSnapshotCards && isLiveLoading))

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

  const toggleSelected = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) {
        next.add(id)
      } else {
        next.delete(id)
      }
      return next
    })
  }

  const selectVisibleReplyable = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const card of visibleReplyableCards) {
        next.add(card.id)
      }
      return next
    })
  }

  const clearSelection = () => setSelectedIds(new Set())

  const bulkMessageMutation = useMutation({
    mutationFn: async ({ message, sessionIds }: { message: string; sessionIds: string[] }) => {
      if (!client) {
        throw new Error("Jules client is not available")
      }

      const results = await Promise.allSettled(
        sessionIds.map((sessionId) => client.sendMessage(`sessions/${sessionId}`, message)),
      )

      let successCount = 0
      for (const result of results) {
        if (result.status === "fulfilled") successCount++
      }

      return {
        successCount,
        failureCount: results.length - successCount,
      }
    },
    onSuccess: ({ successCount, failureCount }, variables) => {
      recordOperatorEvent("bulk_reply", {
        sessionIds: variables.sessionIds,
        sessionCount: variables.sessionIds.length,
        messageLength: variables.message.length,
        successCount,
        failureCount,
      })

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
      setExtraPages([])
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
  const snapshotErrorMessage =
    snapshotCardsQuery.error instanceof Error ? snapshotCardsQuery.error.message : null
  const loadErrorMessage =
    visibleCards.length === 0
      ? (snapshotErrorMessage ?? (isError ? errorMessage : null))
      : null
  const retryLoad = () => {
    void snapshotCardsQuery.refetch()
    void refetch()
  }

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
    setSelectedIds(new Set([id]))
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
          <Button variant="outline" size="sm" className="mt-3" onClick={retryLoad}>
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
            isError={loadErrorMessage !== null}
            errorMessage={loadErrorMessage ?? undefined}
            onRetry={retryLoad}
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
