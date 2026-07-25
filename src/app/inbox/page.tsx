"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { AlertCircle, Columns3, Inbox, List, Send, Sparkles } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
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
import { getJulesClient, type Session } from "@/lib/jules-api"
import {
  INBOX_COLUMN_META,
  INBOX_COLUMNS,
  sortInboxCards,
  type InboxCard,
  type InboxColumn,
  type InboxView,
} from "@/modules/inbox"
import { useInboxStream } from "@/modules/inbox/use-inbox-stream"

import { SessionsBulkMessageDialog } from "../sessions/components/sessions-bulk-message-dialog"
import { getRepoLabelForSession } from "../sessions/components/sessions-get-repo-label"

function isInboxView(value: string | null): value is InboxView {
  return value === "list" || value === "kanban"
}

function isInboxColumn(value: string | null): value is InboxColumn {
  return INBOX_COLUMNS.includes(value as InboxColumn)
}

function canBulkReply(session: Pick<Session, "state">): boolean {
  return session.state === "AWAITING_USER_FEEDBACK" || session.state === "AWAITING_PLAN_APPROVAL"
}

function sessionTitle(card: InboxCard): string {
  return card.session.title?.trim() || `Session ${card.id}`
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

function EmptyInboxState({ hasFilter, onClearFilter }: { hasFilter: boolean; onClearFilter: () => void }) {
  return (
    <div className="rounded-[1.5rem] border border-dashed border-border/80 bg-muted/20 p-8 text-center">
      <Inbox className="mx-auto h-10 w-10 text-muted-foreground" />
      <h2 className="mt-4 text-lg font-semibold">
        {hasFilter ? "No sessions in this column" : "No Jules sessions yet"}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        {hasFilter
          ? "Clear the column filter to see every loaded session."
          : "New and existing Jules sessions will appear here once the catalog syncs."}
      </p>
      {hasFilter ? (
        <Button variant="outline" className="mt-4 rounded-xl" onClick={onClearFilter}>
          Show all columns
        </Button>
      ) : null}
    </div>
  )
}

function InboxCardRow({
  card,
  dateFormatter,
  selected,
  selectable,
  onToggleSelected,
  onOpen,
}: {
  card: InboxCard
  dateFormatter: Intl.DateTimeFormat
  selected: boolean
  selectable: boolean
  onToggleSelected: (checked: boolean) => void
  onOpen: () => void
}) {
  const title = sessionTitle(card)

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open ${title}`}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter") onOpen()
      }}
      className="group grid cursor-pointer gap-3 rounded-2xl border border-border/70 bg-background/82 p-4 shadow-token-sm transition-colors hover:bg-muted/35 md:grid-cols-[auto_minmax(0,1fr)_auto]"
    >
      <div className="flex items-start gap-3">
        {selectable ? (
          <input
            type="checkbox"
            aria-label={`Select ${title}`}
            checked={selected}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => onToggleSelected(event.target.checked)}
            className="mt-1 h-4 w-4 rounded border-border"
          />
        ) : (
          <span className="mt-1 h-4 w-4" aria-hidden />
        )}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-foreground">{title}</h3>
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
          </div>
          <p className="line-clamp-2 text-sm text-muted-foreground">{card.session.prompt}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground md:justify-end">
        <SessionStatus state={card.session.state} />
        <span className="rounded-full border border-border/70 bg-muted/45 px-2.5 py-1">
          {INBOX_COLUMN_META.find((column) => column.id === card.column)?.label}
        </span>
        <span className="rounded-full border border-border/70 bg-muted/45 px-2.5 py-1">
          {getRepoLabelForSession(card.session)}
        </span>
        <span>{dateFormatter.format(card.updatedAtMs)}</span>
      </div>
    </div>
  )
}

function InboxKanbanColumn({
  column,
  cards,
  dateFormatter,
  selectedIds,
  onToggleSelected,
  onOpenCard,
}: {
  column: (typeof INBOX_COLUMN_META)[number]
  cards: InboxCard[]
  dateFormatter: Intl.DateTimeFormat
  selectedIds: Set<string>
  onToggleSelected: (id: string, checked: boolean) => void
  onOpenCard: (id: string) => void
}) {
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

      <div className="space-y-3">
        {cards.length > 0 ? (
          cards.map((card) => (
            <InboxCardRow
              key={card.id}
              card={card}
              dateFormatter={dateFormatter}
              selected={selectedIds.has(card.id)}
              selectable={canBulkReply(card.session)}
              onToggleSelected={(checked) => onToggleSelected(card.id, checked)}
              onOpen={() => onOpenCard(card.id)}
            />
          ))
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 bg-muted/15 p-4 text-center text-xs text-muted-foreground">
            No sessions
          </div>
        )}
      </div>
    </section>
  )
}

export default function InboxPage() {
  const hasConfiguredApiKey = useJulesApiKeyConfigured()
  const client = useMemo(
    () => (hasConfiguredApiKey ? getJulesClient() : null),
    [hasConfiguredApiKey],
  )
  const { data, isLoading, isError, error, refetch } = useJulesSessionsCatalog(client)
  const queryClient = useQueryClient()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkMessage, setBulkMessage] = useState("")
  const [isBulkMessageDialogOpen, setIsBulkMessageDialogOpen] = useState(false)
  useInboxStream({ enabled: hasConfiguredApiKey })

  const viewParam = searchParams.get("view")
  const columnParam = searchParams.get("column")
  const view: InboxView = isInboxView(viewParam) ? viewParam : "list"
  const columnFilter = isInboxColumn(columnParam) ? columnParam : null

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

  const cards = useMemo(
    () => sortInboxCards(data?.sessions ?? []),
    [data?.sessions],
  )
  const visibleCards = useMemo(
    () => (columnFilter ? cards.filter((card) => card.column === columnFilter) : cards),
    [cards, columnFilter],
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

  const updateUrl = (next: { view?: InboxView; column?: InboxColumn | null }) => {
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

    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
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
      queryClient.invalidateQueries({ queryKey: JULES_SESSIONS_CATALOG_QUERY_KEY })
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

  if (!hasConfiguredApiKey) {
    return <NoApiKeyState />
  }

  return (
    <div className="flex flex-col gap-6" aria-busy={isLoading}>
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
          <EmptyInboxState hasFilter={Boolean(columnFilter)} onClearFilter={() => updateUrl({ column: null })} />
        ) : view === "kanban" ? (
          <div className="grid gap-4 xl:grid-cols-4">
            {visibleColumns.map((column) => (
              <InboxKanbanColumn
                key={column.id}
                column={column}
                cards={visibleCards.filter((card) => card.column === column.id)}
                dateFormatter={dateFormatter}
                selectedIds={selectedIds}
                onToggleSelected={toggleSelected}
                onOpenCard={(id) => router.push(`/sessions/${id}`)}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-3 rounded-[1.75rem] border border-border/70 bg-card/85 p-3 shadow-token-sm">
            {visibleCards.map((card) => (
              <InboxCardRow
                key={card.id}
                card={card}
                dateFormatter={dateFormatter}
                selected={selectedIds.has(card.id)}
                selectable={canBulkReply(card.session)}
                onToggleSelected={(checked) => toggleSelected(card.id, checked)}
                onOpen={() => router.push(`/sessions/${card.id}`)}
              />
            ))}
          </div>
        )}
      </section>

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
