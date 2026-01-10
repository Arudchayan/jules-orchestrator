"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type MouseEvent } from "react";
import {
    Card,
    CardContent,
    Button,
    Input,
    SessionStatus,
    Spinner,
} from "@/components/ui";
import { getJulesClient, getSessionId, type Session } from "@/lib/jules-api";

export default function SessionsPage() {
    const client = getJulesClient();
    const [filter, setFilter] = useState<string>("all");
    const [search, setSearch] = useState("");
    const queryClient = useQueryClient();

    const { data, isLoading } = useQuery({
        queryKey: ["sessions"],
        queryFn: () => client?.listSessions(100) || Promise.resolve({ sessions: [] }),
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
            queryClient.setQueryData<{ sessions: Session[] }>(["sessions"], (old) => {
                if (!old) return old;
                return {
                    ...old,
                    sessions: old.sessions.filter(
                        (session) => getSessionId(session) !== sessionId
                    ),
                };
            });
            return { previousSessions };
        },
        onError: (_error, _sessionId, context) => {
            if (context?.previousSessions) {
                queryClient.setQueryData(["sessions"], context.previousSessions);
            }
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ["sessions"] });
        },
    });

    const sessions = data?.sessions || [];

    const filteredSessions = sessions.filter((session) => {
        const matchesFilter =
            filter === "all" ||
            (filter === "active" &&
                ["QUEUED", "PLANNING", "IN_PROGRESS", "AWAITING_PLAN_APPROVAL", "AWAITING_USER_FEEDBACK"].includes(
                    session.state
                )) ||
            session.state === filter;

        const matchesSearch =
            !search ||
            session.title?.toLowerCase().includes(search.toLowerCase()) ||
            session.prompt?.toLowerCase().includes(search.toLowerCase());

        return matchesFilter && matchesSearch;
    });

    const filterOptions = [
        { value: "all", label: "All" },
        { value: "active", label: "Active" },
        { value: "COMPLETED", label: "Completed" },
        { value: "FAILED", label: "Failed" },
    ];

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
            ) : filteredSessions.length > 0 ? (
                <div className="space-y-3">
                    {filteredSessions.map((session) => (
                        <SessionRow
                            key={getSessionId(session) || session.name}
                            session={session}
                            onDelete={(sessionId) => deleteSessionMutation.mutate(sessionId)}
                            isDeleting={deleteSessionMutation.isPending}
                        />
                    ))}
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
        </div>
    );
}

function SessionRow({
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
                        {new Date(session.createTime).toLocaleString()}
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
}
