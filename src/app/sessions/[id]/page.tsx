"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import {
    ArrowLeft,
    ExternalLink,
    Send,
    CheckCircle,
    GitPullRequest,
    Trash2,
    User,
    Bot,
    Cog,
    Pause,
    Play,
    Download,
    Clipboard,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    Button,
    Input,
    SessionStatus,
    Spinner,
    Badge,
    Modal,
} from "@/components/ui";
import { getJulesClient, type Activity, type Artifact } from "@/lib/jules-api";

const ORIGINATOR_ICONS = {
    user: User,
    agent: Bot,
    system: Cog,
} as const;

const ORIGINATOR_COLORS = {
    user: "text-indigo-400",
    agent: "text-emerald-400",
    system: "text-white/40",
} as const;

const buildSessionMarkdown = (session: Session, activities: Activity[]) => {
    const lines: string[] = [];
    lines.push(`# ${session.title || "Untitled Session"}`);
    lines.push("");
    lines.push(`**State:** ${session.state}`);
    lines.push(`**Created:** ${new Date(session.createTime).toLocaleString()}`);
    if (session.prompt) {
        lines.push("");
        lines.push("## Prompt");
        lines.push("");
        lines.push(session.prompt);
    }

    lines.push("");
    lines.push("## Activities");
    lines.push("");

    activities.forEach((activity) => {
        const timestamp = new Date(activity.createTime).toLocaleString();
        const header = `### ${activity.originator.toUpperCase()} • ${timestamp}`;
        const details =
            activity.userMessaged?.userMessage ||
            activity.agentMessaged?.agentMessage ||
            activity.progressUpdated?.description ||
            activity.description ||
            "";
        lines.push(header);
        if (details) {
            lines.push("");
            lines.push(details);
        }
        lines.push("");
    });

    return lines.join("\n").trim() + "\n";
};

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

    // Fetch session
    const {
        data: session,
        isLoading: sessionLoading,
        isError: sessionIsError,
        error: sessionError,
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
        isError: activitiesIsError,
        error: activitiesError,
        refetch: refetchActivities,
    } = useQuery({
        queryKey: ["activities", sessionId],
        queryFn: () => client?.listActivities(`sessions/${sessionId}`, 100),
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
            return [...newActivities, ...prev];
        });
        if (!hasLoadedMore) {
            setNextPageToken(activitiesData.nextPageToken);
        }
    }, [activitiesData, hasLoadedMore]);

    const handleLoadMore = async () => {
        if (!client || !nextPageToken) return;
        setIsLoadingMore(true);
        try {
            setHasLoadedMore(true);
            const data = await client.listActivities(
                `sessions/${sessionId}`,
                100,
                nextPageToken
            );
            setActivities((prev) => [...prev, ...data.activities]);
            setNextPageToken(data.nextPageToken);
        } finally {
            setIsLoadingMore(false);
        }
    };

    const sessionErrorMessage = sessionError instanceof Error ? sessionError.message : "Unknown error";
    const activitiesErrorMessage = activitiesError instanceof Error ? activitiesError.message : "Unknown error";
    const isSessionApiKeyError =
        typeof sessionErrorMessage === "string" &&
        /Jules API Error: (401|403)|unauthorized|forbidden|api key/i.test(sessionErrorMessage);
    const isSessionNetworkError =
        typeof sessionErrorMessage === "string" &&
        /failed to fetch|networkerror|network error|timeout|timed out/i.test(sessionErrorMessage);
    const isActivitiesApiKeyError =
        typeof activitiesErrorMessage === "string" &&
        /Jules API Error: (401|403)|unauthorized|forbidden|api key/i.test(activitiesErrorMessage);
    const isActivitiesNetworkError =
        typeof activitiesErrorMessage === "string" &&
        /failed to fetch|networkerror|network error|timeout|timed out/i.test(activitiesErrorMessage);

    const { data: activityDetail, isLoading: activityLoading } = useQuery({
        queryKey: ["activity", sessionId, selectedActivityId],
        queryFn: () =>
            client?.getActivity(`sessions/${sessionId}`, selectedActivityId ?? ""),
        enabled: !!client && !!sessionId && !!selectedActivityId,
    });

    // Send message mutation
    const sendMutation = useMutation({
        mutationFn: async () => {
            if (!client || !message) return;
            await client.sendMessage(`sessions/${sessionId}`, message);
            setMessage("");
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["activities", sessionId] });
        },
    });

    // Approve plan mutation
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
            queryClient.invalidateQueries({ queryKey: ["activities", sessionId] });
        },
    });

    const resumeMutation = useMutation({
        mutationFn: async () => {
            if (!client) return;
            await client.resumeSession(`sessions/${sessionId}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["session", sessionId] });
            queryClient.invalidateQueries({ queryKey: ["activities", sessionId] });
        },
    });

    // Delete session mutation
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

    const handleDownload = (format: "json" | "markdown") => {
        if (!session) return;
        const exportPayload = { session, activities };
        const isJson = format === "json";
        const blob = isJson
            ? new Blob([JSON.stringify(exportPayload, null, 2)], { type: "application/json" })
            : new Blob([buildSessionMarkdown(session, activities)], { type: "text/markdown" });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `session-${sessionId}.${isJson ? "json" : "md"}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    };

    const handleCopyMarkdown = async () => {
        if (!session) return;
        const markdown = buildSessionMarkdown(session, activities);
        if (typeof navigator === "undefined" || !navigator.clipboard) {
            handleDownload("markdown");
            return;
        }
        try {
            await navigator.clipboard.writeText(markdown);
        } catch (error) {
            console.error("Failed to copy markdown to clipboard", error);
            handleDownload("markdown");
        }
    };

    if (sessionLoading) {
        return (
            <div className="flex justify-center py-20">
                <Spinner className="h-8 w-8" />
            </div>
        );
    }

    if (sessionIsError) {
        return (
            <Card className="border-rose-500/30 bg-rose-500/10">
                <CardContent className="py-12 text-center space-y-4">
                    <p className="text-rose-200 font-medium">Unable to load session</p>
                    <p className="text-white/70">
                        {isSessionApiKeyError
                            ? "Your API key was rejected. Update it in settings and try again."
                            : isSessionNetworkError
                                ? "We couldn’t reach the Jules API. Check your connection and retry."
                                : "Something went wrong loading this session. Retry in a moment."}
                    </p>
                    <div className="flex items-center justify-center gap-2">
                        {isSessionApiKeyError && (
                            <Link href="/settings">
                                <Button variant="outline">Update API Key</Button>
                            </Link>
                        )}
                        <Button onClick={() => refetchSession()}>Retry</Button>
                        <Link href="/sessions">
                            <Button variant="ghost">Back to Sessions</Button>
                        </Link>
                    </div>
                </CardContent>
            </Card>
        );
    }

    if (!session) {
        return (
            <Card>
                <CardContent className="py-12 text-center">
                    <p className="text-white/50">Session not found</p>
                    <Link href="/sessions">
                        <Button variant="outline" className="mt-4">
                            Back to Sessions
                        </Button>
                    </Link>
                </CardContent>
            </Card>
        );
    }

    const needsApproval = session.state === "AWAITING_PLAN_APPROVAL";
    const isPaused = session.state === "PAUSED";
    const isActive = ["QUEUED", "PLANNING", "IN_PROGRESS", "AWAITING_PLAN_APPROVAL", "AWAITING_USER_FEEDBACK"].includes(
        session.state
    );
    const canPause = isActive;

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                    <Link href="/sessions">
                        <Button variant="ghost" size="icon">
                            <ArrowLeft className="h-5 w-5" />
                        </Button>
                    </Link>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-bold">{session.title || "Untitled Session"}</h1>
                            <SessionStatus state={session.state} />
                        </div>
                        <p className="text-white/50 mt-1 text-sm">
                            Created {new Date(session.createTime).toLocaleString()}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {isPaused ? (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => resumeMutation.mutate()}
                            disabled={resumeMutation.isPending}
                        >
                            <Play className="h-4 w-4" />
                            {resumeMutation.isPending ? "Resuming..." : "Resume"}
                        </Button>
                    ) : (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => pauseMutation.mutate()}
                            disabled={!canPause || pauseMutation.isPending}
                        >
                            <Pause className="h-4 w-4" />
                            {pauseMutation.isPending ? "Pausing..." : "Pause"}
                        </Button>
                    )}
                    <a href={session.url} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" size="sm">
                            <ExternalLink className="h-4 w-4" />
                            Open in Jules
                        </Button>
                    </a>
                    <Button variant="outline" size="sm" onClick={() => handleDownload("json")}>
                        <Download className="h-4 w-4" />
                        Export JSON
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleCopyMarkdown}>
                        <Clipboard className="h-4 w-4" />
                        Copy Markdown
                    </Button>
                    <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                            if (confirm("Delete this session?")) {
                                deleteMutation.mutate();
                            }
                        }}
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            {/* Prompt */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Prompt</CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-white/80 whitespace-pre-wrap">{session.prompt}</p>
                </CardContent>
            </Card>

            {/* Approve Plan Action */}
            {needsApproval && (
                <Card className="border-amber-500/30 bg-amber-500/5">
                    <CardContent className="p-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <CheckCircle className="h-5 w-5 text-amber-400" />
                            <span>This session is waiting for plan approval</span>
                        </div>
                        <Button onClick={() => approveMutation.mutate()} disabled={approveMutation.isPending}>
                            {approveMutation.isPending ? "Approving..." : "Approve Plan"}
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* Output (PR) */}
            {session.outputs?.[0]?.pullRequest && (
                <Card className="border-emerald-500/30 bg-emerald-500/5">
                    <CardContent className="p-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <GitPullRequest className="h-5 w-5 text-emerald-400" />
                            <div>
                                <p className="font-medium">{session.outputs[0].pullRequest.title}</p>
                                <p className="text-sm text-white/50">{session.outputs[0].pullRequest.description}</p>
                            </div>
                        </div>
                        <a
                            href={session.outputs[0].pullRequest.url}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <Button variant="outline" size="sm">
                                <ExternalLink className="h-4 w-4" />
                                View PR
                            </Button>
                        </a>
                    </CardContent>
                </Card>
            )}

            {/* Activity Feed */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Activity</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {activitiesIsError && (
                        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-white/70">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <p className="font-medium text-rose-200">Unable to load activity</p>
                                    <p className="text-white/70">
                                        {isActivitiesApiKeyError
                                            ? "Your API key was rejected. Update it in settings and try again."
                                            : isActivitiesNetworkError
                                                ? "We couldn’t reach the Jules API. Check your connection and retry."
                                                : "Something went wrong loading activity updates. Retry in a moment."}
                                    </p>
                                </div>
                                <div className="flex gap-2">
                                    {isActivitiesApiKeyError && (
                                        <Link href="/settings">
                                            <Button variant="outline" size="sm">
                                                Update API Key
                                            </Button>
                                        </Link>
                                    )}
                                    <Button size="sm" onClick={() => refetchActivities()}>
                                        Retry
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                    {activities.length > 0 ? (
                        activities.map((activity) => (
                            <ActivityItem
                                key={activity.id}
                                activity={activity}
                                onApprovePlan={() => approveMutation.mutate()}
                                approvePending={approveMutation.isPending}
                                canApprove={needsApproval}
                                onClick={() => setSelectedActivityId(activity.id)}
                            />
                        ))
                    ) : (
                        <p className="text-white/50 text-center py-4">No activity yet</p>
                    )}
                    {nextPageToken && (
                        <div className="flex justify-center pt-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleLoadMore}
                                disabled={isLoadingMore}
                            >
                                {isLoadingMore ? "Loading..." : "Load more activity"}
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Chat Input (for active sessions) */}
            {isActive && (
                <Card>
                    <CardContent className="p-4">
                        <div className="flex gap-3">
                            <Input
                                placeholder="Send a message to Jules..."
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMutation.mutate()}
                                className="flex-1"
                            />
                            <Button onClick={() => sendMutation.mutate()} disabled={!message || sendMutation.isPending}>
                                <Send className="h-4 w-4" />
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}
            <Modal
                isOpen={!!selectedActivityId}
                onClose={() => setSelectedActivityId(null)}
                title="Activity Details"
            >
                {activityLoading && (
                    <div className="flex justify-center py-10">
                        <Spinner className="h-6 w-6" />
                    </div>
                )}
                {!activityLoading && activityDetail && (
                    <ActivityDetail activity={activityDetail} />
                )}
                {!activityLoading && !activityDetail && (
                    <p className="text-sm text-white/60">No activity details available.</p>
                )}
            </Modal>
        </div>
    );
}

function ActivityItem({
    activity,
    onApprovePlan,
    approvePending,
    canApprove,
    onClick,
}: {
    activity: Activity;
    onApprovePlan: () => void;
    approvePending: boolean;
    canApprove: boolean;
    onClick: () => void;
}) {
    const Icon = ORIGINATOR_ICONS[activity.originator];
    const colorClass = ORIGINATOR_COLORS[activity.originator];
    const artifacts = activity.artifacts ?? [];

    const renderArtifact = (artifact: Artifact, index: number) => {
        if (artifact.bashOutput) {
            const { command, output, exitCode } = artifact.bashOutput;
            return (
                <div key={`bash-${index}`} className="mt-2 rounded-lg bg-white/5 border border-white/10 p-3">
                    <p className="text-xs font-medium text-white/50 mb-2">Command Output (exit {exitCode})</p>
                    <pre className="text-xs text-white/80 whitespace-pre-wrap break-words bg-black/30 rounded-md p-2">
                        <span className="text-emerald-300">$ {command}</span>
                        {"\n"}
                        {output}
                    </pre>
                </div>
            );
        }

        if (artifact.media) {
            const { mimeType, data } = artifact.media;
            const dataUrl = `data:${mimeType};base64,${data}`;
            const isImage = mimeType.startsWith("image/");
            return (
                <div key={`media-${index}`} className="mt-2 rounded-lg bg-white/5 border border-white/10 p-3">
                    <p className="text-xs font-medium text-white/50 mb-2">Media</p>
                    {isImage ? (
                        <img
                            src={dataUrl}
                            alt="Artifact media"
                            className="max-h-80 rounded-md border border-white/10"
                        />
                    ) : (
                        <a
                            href={dataUrl}
                            download={`artifact.${mimeType.split("/")[1] ?? "bin"}`}
                            className="text-sm text-indigo-300 hover:text-indigo-200 underline"
                        >
                            Download {mimeType}
                        </a>
                    )}
                </div>
            );
        }

        if (artifact.changeSet) {
            const patch = artifact.changeSet.gitPatch?.unidiffPatch;
            const summary = patch ? getDiffSummary(patch) : null;
            return (
                <div key={`changeset-${index}`} className="mt-2 rounded-lg bg-white/5 border border-white/10 p-3">
                    <p className="text-xs font-medium text-white/50 mb-2">Change Set</p>
                    {summary ? (
                        <p className="text-sm text-white/80">
                            {summary.files} files changed, {summary.additions} insertions(+), {summary.deletions}{" "}
                            deletions(-)
                        </p>
                    ) : (
                        <p className="text-sm text-white/70">Diff available for download.</p>
                    )}
                    {patch && (
                        <a
                            href={`data:text/plain;charset=utf-8,${encodeURIComponent(patch)}`}
                            download="changeset.patch"
                            className="mt-2 inline-block text-sm text-indigo-300 hover:text-indigo-200 underline"
                        >
                            Download diff
                        </a>
                    )}
                </div>
            );
        }

        return null;
    };

    return (
        <button
            type="button"
            onClick={onClick}
            className="flex w-full gap-3 text-left rounded-xl p-2 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
        >
            <div
                className={`h-8 w-8 rounded-full bg-white/5 flex items-center justify-center flex-shrink-0 ${colorClass}`}
            >
                <Icon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <span className="text-sm font-medium capitalize">{activity.originator}</span>
                    <span className="text-xs text-white/40">{formatActivityTimestamp(activity.createTime)}</span>
                </div>
                <p className="text-sm text-white/70 mt-1">{activity.description}</p>

                {/* Plan Generated */}
                {activity.planGenerated && (
                    <div className="mt-2 p-3 rounded-lg bg-white/5 border border-white/10">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-medium text-white/50">Plan Steps:</p>
                            <Button
                                size="sm"
                                onClick={onApprovePlan}
                                disabled={!canApprove || approvePending}
                            >
                                {approvePending ? "Approving..." : "Approve Plan"}
                            </Button>
                        </div>
                        <ol className="list-decimal list-inside space-y-1">
                            {activity.planGenerated.plan.steps.map((step) => (
                                <li key={step.id} className="text-sm text-white/80">
                                    <span className="font-medium">{step.title}</span>
                                    <span className="text-white/50"> - {step.description}</span>
                                </li>
                            ))}
                        </ol>
                    </div>
                )}

                {activity.planApproved && (
                    <Badge variant="success" className="mt-2">
                        Plan approved: {activity.planApproved.planId}
                    </Badge>
                )}

                {/* Messages */}
                {activity.userMessaged && (
                    <div className="mt-2 p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
                        <p className="text-sm text-white/90">{activity.userMessaged.userMessage}</p>
                    </div>
                )}
                {activity.agentMessaged && (
                    <div className="mt-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                        <p className="text-sm text-white/90">{activity.agentMessaged.agentMessage}</p>
                    </div>
                )}

                {/* Progress */}
                {activity.progressUpdated && (
                    <Badge variant="default" className="mt-2">
                        {activity.progressUpdated.title}
                    </Badge>
                )}

                {/* Session Failed */}
                {activity.sessionFailed && (
                    <Badge variant="error" className="mt-2">
                        Failed: {activity.sessionFailed.reason}
                    </Badge>
                )}

                {/* Artifacts */}
                {artifacts.length > 0 && (
                    <div className="mt-3 space-y-3">
                        <p className="text-xs font-medium text-white/50">Artifacts</p>
                        {artifacts.map((artifact, index) => (
                            <div key={`${activity.id}-artifact-${index}`} className="rounded-lg border border-white/10 bg-white/5 p-3">
                                {artifact.bashOutput && (
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <p className="text-xs font-semibold text-emerald-300">Bash Output</p>
                                            <Badge variant={artifact.bashOutput.exitCode === 0 ? "default" : "error"}>
                                                Exit {artifact.bashOutput.exitCode}
                                            </Badge>
                                        </div>
                                        <p className="text-xs text-white/50">Command</p>
                                        <pre className="whitespace-pre-wrap rounded-md bg-black/40 p-2 text-xs text-white/80 font-mono">
                                            {artifact.bashOutput.command}
                                        </pre>
                                        <p className="text-xs text-white/50">Output</p>
                                        <pre className="whitespace-pre-wrap rounded-md bg-black/40 p-2 text-xs text-white/80 font-mono">
                                            {artifact.bashOutput.output || "No output"}
                                        </pre>
                                    </div>
                                )}

                                {artifact.changeSet && (
                                    <div className="space-y-2">
                                        <p className="text-xs font-semibold text-indigo-300">Change Set</p>
                                        <p className="text-xs text-white/60">Source: {artifact.changeSet.source}</p>
                                        {artifact.changeSet.gitPatch?.suggestedCommitMessage && (
                                            <>
                                                <p className="text-xs text-white/50">Suggested Commit</p>
                                                <pre className="whitespace-pre-wrap rounded-md bg-black/40 p-2 text-xs text-white/80 font-mono">
                                                    {artifact.changeSet.gitPatch.suggestedCommitMessage}
                                                </pre>
                                            </>
                                        )}
                                        {artifact.changeSet.gitPatch?.unidiffPatch && (
                                            <>
                                                <p className="text-xs text-white/50">Patch</p>
                                                <pre className="whitespace-pre-wrap rounded-md bg-black/40 p-2 text-xs text-white/80 font-mono overflow-x-auto">
                                                    {artifact.changeSet.gitPatch.unidiffPatch}
                                                </pre>
                                            </>
                                        )}
                                    </div>
                                )}

                                {artifact.media && (
                                    <div className="space-y-2">
                                        <p className="text-xs font-semibold text-amber-300">Media</p>
                                        <p className="text-xs text-white/60">Type: {artifact.media.mimeType}</p>
                                        {artifact.media.mimeType.startsWith("image/") ? (
                                            <img
                                                src={`data:${artifact.media.mimeType};base64,${artifact.media.data}`}
                                                alt="Artifact media"
                                                className="max-h-64 w-auto rounded-md border border-white/10"
                                            />
                                        ) : (
                                            <>
                                                <p className="text-xs text-white/50">Data</p>
                                                <pre className="whitespace-pre-wrap rounded-md bg-black/40 p-2 text-xs text-white/80 font-mono">
                                                    {artifact.media.data}
                                                </pre>
                                                <a
                                                    href={`data:${artifact.media.mimeType};base64,${artifact.media.data}`}
                                                    download="artifact"
                                                    className="text-xs text-indigo-300 hover:text-indigo-200"
                                                >
                                                    Download media
                                                </a>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </button>
    );
}

function ActivityDetail({ activity }: { activity: Activity }) {
    return (
        <div className="space-y-4">
            <div>
                <p className="text-xs uppercase tracking-wide text-white/40">
                    {activity.originator} • {new Date(activity.createTime).toLocaleString()}
                </p>
                <p className="text-white/80 mt-2 whitespace-pre-wrap">{activity.description}</p>
            </div>

            {activity.planGenerated && (
                <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                    <p className="text-sm font-medium text-white/70">Plan</p>
                    <ol className="mt-2 list-decimal list-inside space-y-1 text-sm text-white/80">
                        {activity.planGenerated.plan.steps.map((step) => (
                            <li key={step.id}>
                                <span className="font-medium">{step.title}</span>
                                <span className="text-white/50"> — {step.description}</span>
                            </li>
                        ))}
                    </ol>
                </div>
            )}

            {activity.planApproved && (
                <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-white/80">
                    <p className="font-medium text-white/70">Plan Approved</p>
                    <p className="mt-2">Plan ID: {activity.planApproved.planId}</p>
                </div>
            )}

            {activity.userMessaged && (
                <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3 text-sm text-white/90">
                    <p className="font-medium text-white/70">User Message</p>
                    <p className="mt-2 whitespace-pre-wrap">{activity.userMessaged.userMessage}</p>
                </div>
            )}

            {activity.agentMessaged && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-white/90">
                    <p className="font-medium text-white/70">Agent Message</p>
                    <p className="mt-2 whitespace-pre-wrap">{activity.agentMessaged.agentMessage}</p>
                </div>
            )}

            {activity.progressUpdated && (
                <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-white/80">
                    <p className="font-medium text-white/70">Progress Update</p>
                    <p className="mt-2">{activity.progressUpdated.title}</p>
                    {activity.progressUpdated.description && (
                        <p className="mt-1 text-white/60">{activity.progressUpdated.description}</p>
                    )}
                </div>
            )}

            {activity.sessionFailed && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-100">
                    <p className="font-medium text-red-200">Session Failed</p>
                    <p className="mt-2">{activity.sessionFailed.reason}</p>
                </div>
            )}

            {activity.sessionCompleted && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-100">
                    <p className="font-medium text-emerald-200">Session Completed</p>
                    <p className="mt-2 text-emerald-100/80">This session completed successfully.</p>
                </div>
            )}

            <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                <p className="text-sm font-medium text-white/70">Artifacts</p>
                {activity.artifacts && activity.artifacts.length > 0 ? (
                    <div className="mt-2 space-y-3 text-sm text-white/80">
                        {activity.artifacts.map((artifact, index) => (
                            <div key={index} className="rounded-lg border border-white/10 bg-white/5 p-3">
                                {artifact.changeSet && (
                                    <div className="space-y-2">
                                        <p className="text-xs uppercase text-white/50">Change Set</p>
                                        <p className="break-words">{artifact.changeSet.source}</p>
                                        {artifact.changeSet.gitPatch && (
                                            <div className="text-xs text-white/60 space-y-1">
                                                <p>Base commit: {artifact.changeSet.gitPatch.baseCommitId}</p>
                                                <p>
                                                    Suggested commit:{" "}
                                                    {artifact.changeSet.gitPatch.suggestedCommitMessage}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}
                                {artifact.bashOutput && (
                                    <div className="space-y-2">
                                        <p className="text-xs uppercase text-white/50">Bash Output</p>
                                        <p className="text-white/70">{artifact.bashOutput.command}</p>
                                        <pre className="whitespace-pre-wrap rounded-md bg-black/40 p-2 text-xs text-white/70">
                                            {artifact.bashOutput.output}
                                        </pre>
                                        <p className="text-xs text-white/50">
                                            Exit code: {artifact.bashOutput.exitCode}
                                        </p>
                                    </div>
                                )}
                                {artifact.media && (
                                    <div className="space-y-2">
                                        <p className="text-xs uppercase text-white/50">Media</p>
                                        <p className="text-white/70">Type: {artifact.media.mimeType}</p>
                                        <p className="text-xs text-white/50">
                                            Data length: {artifact.media.data.length} bytes
                                        </p>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="mt-2 text-sm text-white/60">No artifacts available.</p>
                )}
            </div>
        </div>
    );
}

type DiffSummary = {
    files: number;
    additions: number;
    deletions: number;
};

function getDiffSummary(patch: string): DiffSummary {
    let files = 0;
    let additions = 0;
    let deletions = 0;

    for (const line of patch.split("\n")) {
        if (line.startsWith("diff --git ")) {
            files += 1;
            continue;
        }
        if (line.startsWith("+++ ") || line.startsWith("--- ")) {
            continue;
        }
        if (line.startsWith("+")) {
            additions += 1;
            continue;
        }
        if (line.startsWith("-")) {
            deletions += 1;
        }
    }

    return { files, additions, deletions };
}

function formatActivityTimestamp(timestamp: string) {
    const activityDate = new Date(timestamp);
    const absolute = activityDate.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
    });
    const relative = formatRelativeTime(activityDate);

    if (!relative) {
        return absolute;
    }

    return `${absolute} • ${relative}`;
}

function formatRelativeTime(date: Date) {
    const diffMs = date.getTime() - Date.now();
    const absMs = Math.abs(diffMs);
    const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto", style: "short" });

    if (absMs < 60 * 1000) {
        return rtf.format(Math.round(diffMs / 1000), "second");
    }

    if (absMs < 60 * 60 * 1000) {
        return rtf.format(Math.round(diffMs / (60 * 1000)), "minute");
    }

    if (absMs < 24 * 60 * 60 * 1000) {
        return rtf.format(Math.round(diffMs / (60 * 60 * 1000)), "hour");
    }

    return null;
}
