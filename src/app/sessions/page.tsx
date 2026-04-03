"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  Bot,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Trash2,
} from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react"

import { useToast } from "@/components/toast"
import { SessionStatus } from "@/components/session-status"
import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
import { AssistantPanel } from "@/components/assistant-panel"
import { OnboardingTour, type OnboardingStep } from "@/components/onboarding-tour"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getJulesClient, getSessionId, hasApiKey, type Session } from "@/lib/jules-api"
import { useIsMobile } from "@/hooks/use-mobile"

const ACTIVE_STATES = new Set([
  "QUEUED",
  "PLANNING",
  "IN_PROGRESS",
  "AWAITING_PLAN_APPROVAL",
  "AWAITING_USER_FEEDBACK",
])

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
})

const sessionsTourSteps: OnboardingStep[] = [
  {
    id: "create-session",
    title: "Create a new session",
    description: "Start a new Jules session for your next automation task.",
    targetSelector: '[data-tour="sessions-new"]',
  },
  {
    id: "search",
    title: "Search across sessions",
    description: "Use keywords to quickly find sessions by title or prompt.",
    targetSelector: '[data-tour="sessions-search"]',
  },
  {
    id: "filter",
    title: "Filter by status",
    description: "Narrow down sessions to active, completed, or failed work.",
    targetSelector: '[data-tour="sessions-filters"]',
  },
  {
    id: "actions",
    title: "Review session details",
    description: "Open a session to view progress, or use actions to clean up.",
    targetSelector: '[data-tour="sessions-table"]',
  },
]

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
    limit: 50,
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

  const getRepoLabel = useCallback((session: Session) => {
    const source = session.sourceContext?.source
    if (!source) return "Unknown repository"
    const parts = source.split("/").filter(Boolean)
    if (parts.length >= 2) {
      return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`
    }
    return source
  }, [])

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["sessions"],
    queryFn: () => client?.listSessions(pagination.limit) || Promise.resolve({ sessions: [] }),
    enabled: !!client,
    refetchInterval: 15000,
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

  type SearchableSession = Session & { _searchIndex: string, _createTimeMs: number }
  const searchableSessions: SearchableSession[] = useMemo(() => {
    return sessions.map((session) => ({
      ...session,
      _searchIndex: (
        (session.title || "") +
        " " +
        (session.prompt || "") +
        " " +
        getRepoLabel(session)
      ).toLowerCase(),
      _createTimeMs: Date.parse(session.createTime)
    }))
  }, [sessions, getRepoLabel])

  const filteredSessions = useMemo(() => {
    // Optimization: Lift toLowerCase out of the filter loop
    // Benchmark: Avoids O(N) string allocations and normalizations, significantly improving search performance on large lists.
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
    const groups = new Map<string, (Session & { _searchIndex: string, _createTimeMs: number })[]>()
    filteredSessions.forEach((session) => {
      const repoLabel = getRepoLabel(session)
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
  }, [filteredSessions, getRepoLabel, groupByRepo])

  const filterOptions = [
    { value: "all", label: "All" },
    { value: "active", label: "Active" },
    { value: "COMPLETED", label: "Completed" },
    { value: "FAILED", label: "Failed" },
  ]

  const errorMessage = error instanceof Error ? error.message : "Unknown error"
  const activeSessionsCount = filteredSessions.filter((session) => ACTIVE_STATES.has(session.state)).length
  const awaitingReviewCount = filteredSessions.filter(
    (session) =>
      session.state === "AWAITING_PLAN_APPROVAL" ||
      session.state === "AWAITING_USER_FEEDBACK",
  ).length
  const failedSessionsCount = filteredSessions.filter((session) => session.state === "FAILED").length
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
      <PageHeader
        title="Sessions"
        eyebrow="Delivery"
        description="A clearer review surface for active runs, completed work, and the sessions that still need human attention."
      >
        <Button
          variant="outline"
          className="rounded-xl"
          onClick={() => setIsBulkMessageDialogOpen(true)}
          disabled={waitingForFeedbackCount === 0 || bulkMessageMutation.isPending}
        >
          {bulkMessageMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : <Send className="mr-2 h-4 w-4" />}
          Message waiting for feedback
        </Button>
        <Button asChild className="rounded-xl" data-tour="sessions-new">
          <Link href="/sessions/new">
            <Plus className="mr-2 h-4 w-4" /> New Session
          </Link>
        </Button>
      </PageHeader>

      {isError && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4" />
            Error loading sessions
          </div>
          <p className="mt-1 text-sm opacity-90">{errorMessage}</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <section className="rounded-[1.75rem] border border-border/70 bg-[linear-gradient(180deg,hsl(var(--card))_0%,hsl(var(--background))_100%)] p-5 shadow-sm shadow-black/5 md:p-6">
          <div className="space-y-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className="inline-flex items-center rounded-full border border-border/70 bg-muted/55 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Review queue
                </span>
                <h2 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                  Search quickly, isolate active work, and surface runs that need human review.
                </h2>
                <p className="text-sm leading-7 text-muted-foreground md:text-base">
                  The sessions surface is tuned for triage first: filter fast, scan status clearly, then jump into detail only when a run actually needs attention.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm shadow-black/5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Visible</p>
                  <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{filteredSessions.length}</p>
                </div>
                <div className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm shadow-black/5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Active</p>
                  <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{activeSessionsCount}</p>
                </div>
                <div className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm shadow-black/5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Needs review</p>
                  <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{awaitingReviewCount}</p>
                </div>
                <div className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm shadow-black/5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Failed</p>
                  <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{failedSessionsCount}</p>
                </div>
              </div>
            </div>

            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div className="relative" data-tour="sessions-search">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by title, prompt, or repository"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-11 rounded-2xl border-border/80 bg-background/85 pl-10 shadow-sm shadow-black/5"
                  aria-label="Search sessions"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2" data-tour="sessions-filters">
                {filterOptions.map((option) => (
                  <Button
                    key={option.value}
                    variant={filter === option.value ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilter(option.value)}
                    aria-pressed={filter === option.value}
                    className="rounded-full px-4"
                  >
                    {option.label}
                  </Button>
                ))}
                <Button
                  variant={groupByRepo ? "default" : "outline"}
                  size="sm"
                  onClick={() => setGroupByRepo((prev) => !prev)}
                  aria-pressed={groupByRepo}
                  disabled={isMobile}
                  className="rounded-full px-4"
                >
                  {isMobile ? "Repo groups on desktop" : groupByRepo ? "Grouped by repo" : "Group by repo"}
                </Button>
              </div>
            </div>
          </div>
        </section>

        <AssistantPanel
          title="Sessions assistant"
          description="Generate a quick read on active work, explain recent activity, or prep the next follow-up before opening a session."
          contextLabel="Sessions"
        />
      </div>

      <section className="overflow-hidden rounded-[1.75rem] border border-border/70 bg-card/85 shadow-sm shadow-black/5" data-tour="sessions-table">
        <div className="flex flex-col gap-3 border-b border-border/70 px-5 py-5 md:flex-row md:items-end md:justify-between md:px-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Session inventory
            </p>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">Current session activity</h2>
            <p className="text-sm leading-6 text-muted-foreground">
              Review live work, completed runs, and follow-up actions in one place.
            </p>
          </div>
          {(search || filter !== "all") && (
            <Button variant="outline" className="rounded-xl" onClick={() => { setSearch(""); setFilter("all") }}>
              Clear filters
            </Button>
          )}
        </div>

        <div className="p-3 md:p-4">
          {isLoading ? (
            <div className="flex h-[300px] items-center justify-center">
              <Spinner />
            </div>
          ) : filteredSessions.length > 0 ? (
            groupByRepo ? (
              <div className="flex flex-col gap-4 p-1 md:p-2">
                {groupedSessions.map(([repoLabel, sessionsForRepo]) => (
                  <div key={repoLabel} className="overflow-hidden rounded-[1.5rem] border border-border/70 bg-background/80 shadow-sm shadow-black/5">
                    <div className="flex items-center justify-between border-b border-border/70 px-4 py-4">
                      <div>
                        <h3 className="text-base font-semibold tracking-tight text-foreground">{repoLabel}</h3>
                        <p className="text-xs text-muted-foreground">
                          {sessionsForRepo.length} session
                          {sessionsForRepo.length === 1 ? "" : "s"}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="rounded-xl"
                        onClick={() => setSearch(repoLabel === "Unknown repository" ? "" : repoLabel)}
                      >
                        Filter
                      </Button>
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[100px]">ID</TableHead>
                          <TableHead>Title</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Created</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sessionsForRepo.map((session) => (
                          <TableRow key={getSessionId(session)} className="border-border/70 transition-colors hover:bg-muted/30">
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {getSessionId(session).substring(0, 8)}
                            </TableCell>
                            <TableCell className="font-medium">
                              <div className="flex flex-col">
                                <Link
                                  href={`/sessions/${getSessionId(session)}`}
                                  className="hover:underline"
                                >
                                  <span className="truncate max-w-[300px] block">
                                    {session.title || "Untitled Session"}
                                  </span>
                                </Link>
                                <span className="text-xs text-muted-foreground truncate max-w-[300px] block">
                                  {session.prompt}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <SessionStatus state={session.state} />
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {dateFormatter.format(session._createTimeMs)}
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="rounded-xl">
                                    <MoreHorizontal className="h-4 w-4" />
                                    <span className="sr-only">Actions</span>
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                  <DropdownMenuItem asChild>
                                    <Link href={`/sessions/${getSessionId(session)}`}>View Details</Link>
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    className="text-destructive focus:text-destructive"
                                    onClick={() => setSessionToDelete(getSessionId(session))}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ))}
              </div>
            ) : (
            mounted && isMobile ? (
              <div className="flex flex-col gap-3 p-1">
                {filteredSessions.map((session) => (
                  <div
                    key={getSessionId(session)}
                    className="flex items-start gap-3 rounded-[1.5rem] border border-border/70 bg-background/80 p-4 shadow-sm shadow-black/5 transition-colors hover:bg-muted/35"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex rounded-full border border-border/70 bg-muted/50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                          {getRepoLabel(session)}
                        </span>
                      </div>
                      <Link
                        href={`/sessions/${getSessionId(session)}`}
                        className="hover:underline"
                      >
                        <p className="truncate text-sm font-medium">
                          {session.title || "Untitled Session"}
                        </p>
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {session.prompt}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <SessionStatus state={session.state} />
                        <span className="text-[10px] text-muted-foreground">
                          {dateFormatter.format(session._createTimeMs)}
                        </span>
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 rounded-xl">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Actions</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuItem asChild>
                          <Link href={`/sessions/${getSessionId(session)}`}>View Details</Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => setSessionToDelete(getSessionId(session))}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                ))}
              </div>
            ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-border/70">
                  <TableHead className="w-[100px]">ID</TableHead>
                  <TableHead>Session</TableHead>
                  <TableHead>Repository</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSessions.map((session: Session & { _searchIndex: string; _createTimeMs: number }) => (
                  <TableRow key={getSessionId(session)} className="border-border/70 transition-colors hover:bg-muted/30">
                    <TableCell className="font-mono text-xs text-muted-foreground">
                       {getSessionId(session).substring(0, 8)}
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex flex-col">
                        <Link href={`/sessions/${getSessionId(session)}`} className="hover:underline">
                            <span className="truncate max-w-[300px] block">{session.title || "Untitled Session"}</span>
                        </Link>
                        <span className="text-xs text-muted-foreground truncate max-w-[300px] block">
                           {session.prompt}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {getRepoLabel(session)}
                    </TableCell>
                    <TableCell>
                      <SessionStatus state={session.state} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                       {dateFormatter.format(session._createTimeMs)}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="rounded-xl">
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Actions</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuItem asChild>
                            <Link href={`/sessions/${getSessionId(session)}`}>View Details</Link>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setSessionToDelete(getSessionId(session))}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            )
            )
          ) : (
            <EmptyState
              icon={!client ? AlertCircle : search || filter !== "all" ? Search : Bot}
              title={
                !client
                  ? hasConfiguredApiKey
                    ? "Client unavailable"
                    : "API key required"
                  : search || filter !== "all"
                    ? "No matches found"
                    : "No sessions found"
              }
              description={
                !client
                  ? hasConfiguredApiKey
                    ? "Reload the app and try again."
                    : "Add your Jules API key in settings before viewing sessions."
                  : search || filter !== "all"
                    ? "Try adjusting your filters or search query."
                    : "Start your first automation session to get things moving."
              }
              action={
                !client ? (
                  hasConfiguredApiKey ? (
                    <Button variant="outline" onClick={() => window.location.reload()}>Reload</Button>
                  ) : (
                    <Button asChild>
                      <Link href="/settings">Open Settings</Link>
                    </Button>
                  )
                ) : (search || filter !== "all") ? (
                  <Button variant="outline" onClick={() => { setSearch(""); setFilter("all"); }}>Clear Filters</Button>
                ) : (
                  <Button asChild>
                    <Link href="/sessions/new">Create Session</Link>
                  </Button>
                )
              }
              className="min-h-[280px] border-none bg-transparent shadow-none"
            />
          )}
        </div>
      </section>

      {filteredSessions.length > 0 && pagination.nextPageToken && (
         <div className="flex justify-center pt-2">
            <Button
                variant="outline"
                onClick={handleLoadMore}
                disabled={isLoadingMore}
            >
                {isLoadingMore ? <Spinner className="mr-2 h-4 w-4" /> : null}
                Load more
            </Button>
         </div>
      )}
      {loadMoreError && (
          <p className="text-center text-sm text-destructive">{loadMoreError}</p>
      )}

      <Dialog open={isBulkMessageDialogOpen} onOpenChange={handleBulkDialogOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Message waiting sessions</DialogTitle>
            <DialogDescription>
              Send one message to all {waitingForFeedbackCount} loaded session{waitingForFeedbackCount === 1 ? "" : "s"} awaiting user feedback.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <label htmlFor="bulk-session-message" className="text-sm font-medium text-foreground">
              Message
            </label>
            <textarea
              id="bulk-session-message"
              value={bulkMessage}
              onChange={(event) => setBulkMessage(event.target.value)}
              placeholder="Tell Jules what to send to each waiting session"
              className="flex min-h-28 w-full rounded-2xl border border-border/80 bg-background/85 px-3 py-2 text-sm shadow-sm shadow-black/5 transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={bulkMessageMutation.isPending}
            />
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => handleBulkDialogOpenChange(false)}
              disabled={bulkMessageMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleBulkMessageSubmit}
              disabled={!trimmedBulkMessage || bulkMessageMutation.isPending}
            >
              {bulkMessageMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : null}
              Send message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!sessionToDelete} onOpenChange={(open) => !open && setSessionToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Session</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this session? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSessionToDelete(null)}
              disabled={deleteSessionMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (sessionToDelete) deleteSessionMutation.mutate(sessionToDelete)
              }}
              disabled={deleteSessionMutation.isPending}
            >
              {deleteSessionMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
