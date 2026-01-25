"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    Button,
    Spinner,
    Modal,
} from "@/components/ui";
import { getJulesClient, type Activity } from "@/lib/jules-api";

// New Components
import { SessionHeader } from "./components/session-header";
import { ChatFeed } from "./components/chat-feed";
import { ChatInput } from "./components/chat-input";
import { ActivityDetail } from "./components/activity-detail";
import { PullRequestOutputs } from "./components/pr-outputs";

export default function SessionDetailPage() {
    const params = useParams();
    const router = useRouter();
    const queryClient = useQueryClient();
    const client = getJulesClient();
    const sessionId = params.id as string;

    const [message, setMessage] = useState("");
    const [activities, setActivities] = useState<Activity[]>([]);
    const [nextPageToken, setNextPageToken] = useState<string | undefined>();
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [hasLoadedMore, setHasLoadedMore] = useState(false);
    const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

    // Fetch session
    const {
        data: session,
        isLoading: sessionLoading,
        isError: sessionIsError,
        refetch: refetchSession,
    } = useQuery({
        queryKey: ["session", sessionId],
        queryFn: () => client?.getSession(`sessions/${sessionId}`),
        enabled: !!client && !!sessionId,
        refetchInterval: 5000,
    });

    // Fetch activities
    const {
        data: activitiesData,
        refetch: _refetchActivities,
    } = useQuery({
        queryKey: ["activities", sessionId],
        queryFn: () => client?.listActivities(`sessions/${sessionId}`, 50),
        enabled: !!client && !!sessionId,
        refetchInterval: 5000,
    });

    useEffect(() => {
        setActivities([]);
        setNextPageToken(undefined);
        setHasLoadedMore(false);
    }, [sessionId]);

    useEffect(() => {
        if (!activitiesData) return;
        setActivities((prev) => {
            if (!hasLoadedMore) {
                return activitiesData.activities || [];
            }
            const existingIds = new Set(prev.map((activity) => activity.id));
            const newActivities = activitiesData.activities.filter(
                (activity) => !existingIds.has(activity.id)
            );
            return [...prev, ...newActivities];
        });
        if (!hasLoadedMore) {
            setNextPageToken(activitiesData.nextPageToken);
        }
    }, [activitiesData, hasLoadedMore]);

    const handleLoadMore = async () => {
        if (!client || !nextPageToken || isLoadingMore) return;
        setIsLoadingMore(true);
        try {
            setHasLoadedMore(true);
            const data = await client.listActivities(
                `sessions/${sessionId}`,
                50,
                nextPageToken
            );
            setActivities((prev) => [...prev, ...data.activities]);
            setNextPageToken(data.nextPageToken);
        } finally {
            setIsLoadingMore(false);
        }
    };

    const { data: activityDetail, isLoading: activityLoading } = useQuery({
        queryKey: ["activity", sessionId, selectedActivityId],
        queryFn: () =>
            client?.getActivity(`sessions/${sessionId}`, selectedActivityId ?? ""),
        enabled: !!client && !!sessionId && !!selectedActivityId,
    });

    // Mutations
    const sendMutation = useMutation({
        mutationFn: async () => {
            if (!client || !message) return;
            const msg = message;
            setMessage("");
            await client.sendMessage(`sessions/${sessionId}`, msg);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["activities", sessionId] });
        },
    });

    const approveMutation = useMutation({
        mutationFn: async () => {
            if (!client) return;
            await client.approvePlan(`sessions/${sessionId}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["session", sessionId] });
            queryClient.invalidateQueries({ queryKey: ["activities", sessionId] });
        },
    });

    const pauseMutation = useMutation({
        mutationFn: async () => {
            if (!client) return;
            await client.pauseSession(`sessions/${sessionId}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["session", sessionId] });
        },
    });

    const resumeMutation = useMutation({
        mutationFn: async () => {
            if (!client) return;
            await client.resumeSession(`sessions/${sessionId}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["session", sessionId] });
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async () => {
            if (!client) return;
            await client.deleteSession(`sessions/${sessionId}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["sessions"] });
            router.push("/sessions");
        },
    });

    if (sessionLoading) {
        return (
            <div className="flex flex-col items-center justify-center py-32 space-y-4">
                <Spinner className="h-8 w-8 text-indigo-500" />
                <p className="text-sm text-white/40 animate-pulse">Initializing session context...</p>
            </div>
        );
    }

    if (sessionIsError || !session) {
        return (
            <div className="max-w-2xl mx-auto py-20 px-6">
                <Card className="border-rose-500/20 bg-rose-500/5 backdrop-blur-md">
                    <CardHeader>
                        <CardTitle className="text-rose-400">Connection Interrupted</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-white/60">
                            The secure connection to the Jules Orchestrator was lost. This can happen if the API key is invalid or the session has expired.
                        </p>
                        <div className="flex gap-3">
                            <Button onClick={() => refetchSession()}>Reconnect</Button>
                            <Link href="/sessions">
                                <Button variant="ghost">Dashboard</Button>
                            </Link>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    const needsApproval = session.state === "AWAITING_PLAN_APPROVAL";
    const isPaused = session.state === "PAUSED";
    const isActive = ["QUEUED", "PLANNING", "IN_PROGRESS", "AWAITING_PLAN_APPROVAL", "AWAITING_USER_FEEDBACK"].includes(
        session.state
    );
    const outputs = session.outputs ?? [];

    return (
        <div className="flex flex-col h-[calc(100vh-4rem)] -m-6 overflow-hidden bg-black/40">
            {/* Context Header */}
            <div className="p-6 pb-4 border-b border-white/5 bg-black/40 backdrop-blur-2xl z-20 shadow-xl">
                <SessionHeader
                    session={session}
                    isPaused={isPaused}
                    canPause={isActive}
                    onPause={() => pauseMutation.mutate()}
                    onResume={() => resumeMutation.mutate()}
                    onDelete={() => setIsDeleteModalOpen(true)}
                    pausePending={pauseMutation.isPending}
                    resumePending={resumeMutation.isPending}
                />
            </div>

            {/* Main Chat Area */}
            <div className="flex-1 flex flex-col min-h-0 relative">
                {outputs.length > 0 && (
                    <div className="px-6 pt-4">
                        <PullRequestOutputs outputs={outputs} />
                    </div>
                )}
                <ChatFeed
                    activities={activities}
                    isLoadingMore={isLoadingMore}
                    hasMore={!!nextPageToken}
                    onLoadMore={handleLoadMore}
                    onApprovePlan={() => approveMutation.mutate()}
                    approvePending={approveMutation.isPending}
                    canApprove={needsApproval}
                    onActivityClick={(id) => setSelectedActivityId(id)}
                />

                {/* Sticky Input Bar */}
                {isActive && (
                    <ChatInput
                        value={message}
                        onChange={setMessage}
                        onSend={() => sendMutation.mutate()}
                        isPending={sendMutation.isPending}
                    />
                )}
            </div>

            {/* Artifact Detail Modal */}
            <Modal
                isOpen={!!selectedActivityId}
                onClose={() => setSelectedActivityId(null)}
                title="Activity Analysis"
            >
                {activityLoading ? (
                    <div className="flex justify-center py-20">
                        <Spinner className="h-6 w-6" />
                    </div>
                ) : activityDetail ? (
                    <ActivityDetail activity={activityDetail} />
                ) : (
                    <div className="py-20 text-center text-white/20">
                        <p className="text-sm">Information payload missing or unavailable.</p>
                    </div>
                )}
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                title="Delete Session?"
            >
                <div className="space-y-4">
                    <p className="text-white/70">
                        Are you sure you want to permanently delete this session? This action cannot be undone.
                    </p>
                    <div className="flex justify-end gap-3">
                        <Button
                            variant="ghost"
                            onClick={() => setIsDeleteModalOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={() => {
                                deleteMutation.mutate();
                                setIsDeleteModalOpen(false);
                            }}
                        >
                            Delete
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
