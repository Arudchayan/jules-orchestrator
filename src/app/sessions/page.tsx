"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  Bot,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
} from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"

import { SessionStatus } from "@/components/session-status"
import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
import { AssistantPanel } from "@/components/assistant-panel"
import { OnboardingTour, type OnboardingStep } from "@/components/onboarding-tour"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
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
import { PresenceAvatars } from "@/components/presence-avatars"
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
  const client = getJulesClient()
  const hasConfiguredApiKey = hasApiKey()
  const [filter, setFilter] = useState<string>("all")
  const [search, setSearch] = useState("")
  const [groupByRepo, setGroupByRepo] = useState(false)
  const [sessions, setSessions] = useState<Session[]>([])
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null)
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 50,
    nextPageToken: undefined as string | undefined,
  })
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const isMobile = useIsMobile()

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
    <div className="flex flex-col gap-6 p-0">
      <OnboardingTour steps={sessionsTourSteps} storageKey="onboarding.sessions.v1" />
      <PageHeader title="Sessions" description="Manage your Jules coding sessions">
        <Button asChild data-tour="sessions-new">
          <Link href="/sessions/new">
            <Plus className="mr-2 h-4 w-4" /> New Session
          </Link>
        </Button>
      </PageHeader>
      <AssistantPanel
        title="Sessions Assistant"
        description="Get quick summaries and suggestions on your active work."
        contextLabel="Sessions"
      />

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

      <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
        <div className="relative" data-tour="sessions-search">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search sessions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 w-full md:w-[300px]"
            aria-label="Search sessions"
          />
        </div>
        <div className="rounded-lg border bg-card/70 p-3">
          <div className="mb-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
            <div>
              <span className="font-medium text-foreground">{filteredSessions.length}</span> total sessions
            </div>
            <div className="text-right">
              <span className="font-medium text-foreground">{activeSessionsCount}</span> active now
            </div>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide md:flex-wrap">
            <Button
              variant={groupByRepo ? "default" : "outline"}
              size="sm"
              onClick={() => setGroupByRepo((prev) => !prev)}
              aria-pressed={groupByRepo}
              disabled={isMobile}
              className="shrink-0"
            >
              {isMobile ? "Group by Repo (desktop)" : groupByRepo ? "Grouped by Repo" : "Group by Repo"}
            </Button>
            <div className="flex items-center gap-2 shrink-0" data-tour="sessions-filters">
              {filterOptions.map((option) => (
                <Button
                  key={option.value}
                  variant={filter === option.value ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFilter(option.value)}
                  aria-pressed={filter === option.value}
                  className="shrink-0"
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="p-0" />
        <CardContent className="p-0" data-tour="sessions-table">
          {isLoading ? (
            <div className="flex h-[300px] items-center justify-center">
              <Spinner />
            </div>
          ) : filteredSessions.length > 0 ? (
            groupByRepo ? (
              <div className="flex flex-col gap-4 p-4">
                {groupedSessions.map(([repoLabel, sessionsForRepo]) => (
                  <div key={repoLabel} className="rounded-lg border bg-background">
                    <div className="flex items-center justify-between border-b px-4 py-3">
                      <div>
                        <h3 className="text-sm font-semibold">{repoLabel}</h3>
                        <p className="text-xs text-muted-foreground">
                          {sessionsForRepo.length} session
                          {sessionsForRepo.length === 1 ? "" : "s"}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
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
                          <TableRow
                            key={getSessionId(session)}
                            className="hover:bg-muted/50 transition-colors"
                          >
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
                                  <Button variant="ghost" size="icon">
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
            isMobile ? (
              <div className="flex flex-col gap-2 p-3">
                {filteredSessions.map((session) => (
                  <div
                    key={getSessionId(session)}
                    className="flex items-start gap-3 rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/sessions/${getSessionId(session)}`}
                        className="hover:underline"
                      >
                        <p className="font-medium text-sm truncate">
                          {session.title || "Untitled Session"}
                        </p>
                      </Link>
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {session.prompt}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <SessionStatus state={session.state} />
                        <span className="text-[10px] text-muted-foreground">
                          {dateFormatter.format(session._createTimeMs)}
                        </span>
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="shrink-0 h-11 w-11">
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
                <TableRow>
                  <TableHead className="w-[100px]">ID</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Presence</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSessions.map((session: Session & { _searchIndex: string; _createTimeMs: number }) => (
                  <TableRow key={getSessionId(session)} className="hover:bg-muted/50 transition-colors">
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
                    <TableCell>
                      <SessionStatus state={session.state} />
                    </TableCell>
                    <TableCell>
                      <PresenceAvatars seed={getSessionId(session)} max={3} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                       {dateFormatter.format(session._createTimeMs)}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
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
              className="border-none shadow-none"
            />
          )}
        </CardContent>
      </Card>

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
