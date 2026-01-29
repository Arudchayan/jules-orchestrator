"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useMemo, useCallback, memo, type MouseEvent } from "react";
import {
    Card,
    CardContent,
    Button,
    Input,
    SessionStatus,
    Spinner,
    Modal,
} from "@/components/ui";
import { getJulesClient, getSessionId, type Session } from "@/lib/jules-api";

// Optimization: Define constant lookup set outside component to prevent reallocation
const ACTIVE_STATES = new Set([
  "QUEUED",
  "PLANNING",
  "IN_PROGRESS",
  "AWAITING_PLAN_APPROVAL",
  "AWAITING_USER_FEEDBACK"
]);

// Optimization: Use shared Intl.DateTimeFormat for faster date formatting
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

export default function SessionsPage() {
    const client = getJulesClient();
    const [filter, setFilter] = useState<string>("all");
    const [search, setSearch] = useState("");
    const [sessions, setSessions] = useState<Session[]>([]);
    const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 50,
        nextPageToken: undefined as string | undefined,
    });
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
    const queryClient = useQueryClient();

    const { data, isLoading, isError, error, refetch } = useQuery({
        queryKey: ["sessions"],
        queryFn: () => client?.listSessions(pagination.limit) || Promise.resolve({ sessions: [] }),
        enabled: !!client,
        refetchInterval: 15000,
    });

    const deleteSessionMutation = useMutation({
        mutationFn: async (sessionId: string) => {
            if (!client) {
                throw new Error("Jules client is not available");
            }
            return client.deleteSession(sessionId);
        },
        onMutate: async (sessionId) => {
            await queryClient.cancelQueries({ queryKey: ["sessions"] });
            const previousSessions = queryClient.getQueryData<{ sessions: Session[] }>([
                "sessions",
            ]);
            const previousLocalSessions = sessions;
            queryClient.setQueryData<{ sessions: Session[] }>(["sessions"], (old) => {
                if (!old) return old;
                return {
                    ...old,
                    sessions: old.sessions.filter(
                        (session) => getSessionId(session) !== sessionId
                    ),
                };
            });
            setSessions((current) =>
                current.filter((session) => getSessionId(session) !== sessionId)
            );
            return { previousSessions, previousLocalSessions };
        },
        onError: (_error, _sessionId, context) => {
            if (context?.previousSessions) {
                queryClient.setQueryData(["sessions"], context.previousSessions);
            }
            if (context?.previousLocalSessions) {
                setSessions(context.previousLocalSessions);
            }
        },
        onSettled: () => {
            setSessionToDelete(null);
            queryClient.invalidateQueries({ queryKey: ["sessions"] });
        },
    });

    useEffect(() => {
        setSessions(data?.sessions || []);
        setPagination((prev) => ({
            ...prev,
            page: 1,
            nextPageToken: data?.nextPageToken,
        }));
        setLoadMoreError(null);
    }, [data]);

    // Optimization: Memoize filtered results to prevent re-calculation on every render
    const filteredSessions = useMemo(() => {
        return sessions.filter((session) => {
            const matchesFilter =
                filter === "all" ||
                (filter === "active" && ACTIVE_STATES.has(session.state)) ||
                session.state === filter;

            const matchesSearch =
                !search ||
                session.title?.toLowerCase().includes(search.toLowerCase()) ||
                session.prompt?.toLowerCase().includes(search.toLowerCase());

            return matchesFilter && matchesSearch;
        });
    }, [sessions, filter, search]);

    const filterOptions = [
        { value: "all", label: "All" },
        { value: "active", label: "Active" },
        { value: "COMPLETED", label: "Completed" },
        { value: "FAILED", label: "Failed" },
    ];

    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const isApiKeyError =
        typeof errorMessage === "string" &&
        /Jules API Error: (401|403)|unauthorized|forbidden|api key/i.test(errorMessage);
    const isNetworkError =
        typeof errorMessage === "string" &&
        /failed to fetch|networkerror|network error|timeout|timed out/i.test(errorMessage);

    // Optimization: Stable callback to prevent re-renders of SessionRow
    const handleDeleteSession = useCallback((sessionId: string) => {
        setSessionToDelete(sessionId);
    }, []);

    const handleLoadMore = async () => {
        if (!client || !pagination.nextPageToken) return;
        setIsLoadingMore(true);
        setLoadMoreError(null);
        try {
            const nextPage = await client.listSessions(pagination.limit, pagination.nextPageToken);
            setSessions((prev) => [...prev, ...(nextPage.sessions || [])]);
            setPagination((prev) => ({
                ...prev,
                page: prev.page + 1,
                nextPageToken: nextPage.nextPageToken,
            }));
        } catch (err) {
            setLoadMoreError(err instanceof Error ? err.message : "Unable to load more sessions.");
        } finally {
            setIsLoadingMore(false);
        }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Sessions</h1>
                    <p className="text-white/50 mt-1">Manage your Jules coding sessions</p>
                </div>
                <Link href="/sessions/new">
                    <Button size="lg">
                        <Plus className="h-5 w-5" />
                        New Session
                    </Button>
                </Link>
            </div>

            {isError && (
                <Card className="border-rose-500/30 bg-rose-500/10">
                    <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <p className="font-medium text-rose-200">Unable to load sessions</p>
                            <p className="text-sm text-white/70">
                                {isApiKeyError
                                    ? "Your API key was rejected. Update it in settings and try again."
                                    : isNetworkError
                                        ? "We couldn’t reach the Jules API. Check your connection and retry."
                                        : "Something went wrong fetching sessions. Retry in a moment."}
                            </p>
                        </div>
                        <div className="flex gap-2">
                            {isApiKeyError && (
                                <Link href="/settings">
                                    <Button variant="outline" size="sm">
                                        Update API Key
                                    </Button>
                                </Link>
                            )}
                            <Button size="sm" onClick={() => refetch()}>
                                Retry
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                    <Input
                        placeholder="Search sessions..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-10"
                    />
                </div>
                <div className="flex gap-2">
                    {filterOptions.map((option) => (
                        <Button
                            key={option.value}
                            variant={filter === option.value ? "default" : "outline"}
                            size="sm"
                            onClick={() => setFilter(option.value)}
                        >
                            {option.label}
                        </Button>
                    ))}
                </div>
            </div>

            {/* Sessions List */}
            {isLoading ? (
                <div className="flex justify-center py-12">
                    <Spinner className="h-8 w-8" />
                </div>
            ) : isError ? (
                <Card>
                    <CardContent className="py-16 text-center space-y-4">
                        <p className="text-white/50">
                            {isApiKeyError
                                ? "Sessions are unavailable until you update your API key."
                                : "We couldn’t load sessions right now."}
                        </p>
                        <div className="flex items-center justify-center gap-2">
                            {isApiKeyError && (
                                <Link href="/settings">
                                    <Button variant="outline">Update API Key</Button>
                                </Link>
                            )}
                            <Button onClick={() => refetch()}>Retry</Button>
                        </div>
                    </CardContent>
                </Card>
            ) : filteredSessions.length > 0 ? (
                <div className="space-y-3">
                    {filteredSessions.map((session) => (
                        <SessionRow
                            key={getSessionId(session) || session.name}
                            session={session}
                            onDelete={handleDeleteSession}
                            isDeleting={deleteSessionMutation.isPending && sessionToDelete === getSessionId(session)}
                        />
                    ))}
                    <div className="flex flex-col items-center gap-2 pt-2">
                        {pagination.nextPageToken ? (
                            <Button
                                variant="outline"
                                onClick={handleLoadMore}
                                disabled={isLoadingMore}
                            >
                                {isLoadingMore ? <Spinner className="h-4 w-4" /> : "Load more"}
                            </Button>
                        ) : (
                            <p className="text-sm text-white/50">All sessions loaded.</p>
                        )}
                        {loadMoreError && (
                            <p className="text-sm text-rose-200">{loadMoreError}</p>
                        )}
                    </div>
                </div>
            ) : (
                <Card>
                    <CardContent className="py-16 text-center">
                        <p className="text-white/50 mb-4">
                            {search || filter !== "all"
                                ? "No sessions match your filters"
                                : "No sessions yet"}
                        </p>
                        <Link href="/sessions/new">
                            <Button>Create Your First Session</Button>
                        </Link>
                    </CardContent>
                </Card>
            )}

            <Modal
                isOpen={!!sessionToDelete}
                onClose={() => !deleteSessionMutation.isPending && setSessionToDelete(null)}
                title="Delete Session"
            >
                <div className="space-y-4">
                    <p className="text-sm text-white/70">
                        Are you sure you want to permanently delete this session? This action cannot be undone.
                    </p>
                    <div className="flex justify-end gap-3">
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
                                if (sessionToDelete) deleteSessionMutation.mutate(sessionToDelete);
                            }}
                            disabled={deleteSessionMutation.isPending}
                        >
                            {deleteSessionMutation.isPending ? (
                                <>
                                    <Spinner className="mr-2 h-4 w-4" />
                                    Deleting...
                                </>
                            ) : (
                                "Delete"
                            )}
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}

// Optimization: Memoize SessionRow to prevent re-renders when parent list changes
// but specific session data hasn't changed (e.g. during filtering or polling).
const SessionRow = memo(function SessionRow({
    session,
    onDelete,
    isDeleting,
}: {
    session: Session;
    onDelete: (sessionId: string) => void;
    isDeleting: boolean;
}) {
    const sessionId = getSessionId(session);

    const handleDelete = (event: MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        event.stopPropagation();
        if (sessionId) {
            onDelete(sessionId);
        }
    };

    return (
        <Link href={`/sessions/${sessionId}`}>
            <Card className="transition-all duration-200 hover:border-indigo-500/30 hover:shadow-lg hover:shadow-indigo-500/10 cursor-pointer">
                <CardContent className="p-4 flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3">
                            <h3 className="font-medium text-white truncate">
                                {session.title || "Untitled Session"}
                            </h3>
                            <SessionStatus state={session.state} />
                        </div>
                        <p className="text-sm text-white/50 truncate mt-1">
                            {session.prompt}
                        </p>
                    </div>
                    <div className="text-sm text-white/40 whitespace-nowrap">
                        {dateFormatter.format(new Date(session.createTime))}
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={handleDelete}
                        disabled={isDeleting}
                        aria-label="Delete session"
                        className="text-white/50 hover:text-white"
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                </CardContent>
            </Card>
        </Link>
    );
}, (prev, next) => {
    // Only re-render if:
    // 1. Session identity changed (unlikely for same key)
    // 2. Session updateTime changed (data updated)
    // 3. Deleting state changed for this specific row
    return (
        getSessionId(prev.session) === getSessionId(next.session) &&
        prev.session.updateTime === next.session.updateTime &&
        prev.isDeleting === next.isDeleting
    );
});
