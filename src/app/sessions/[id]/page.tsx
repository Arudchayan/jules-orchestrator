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
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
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

export default function SessionDetailPage() {
    const params = useParams();
    const router = useRouter();
    const queryClient = useQueryClient();
    const client = getJulesClient();
    const sessionId = params.id as string;

    const [message, setMessage] = useState("");

    // Fetch session
    const { data: session, isLoading: sessionLoading } = useQuery({
        queryKey: ["session", sessionId],
        queryFn: () => client?.getSession(`sessions/${sessionId}`),
        enabled: !!client && !!sessionId,
        refetchInterval: 5000,
    });

    // Fetch activities
    const { data: activitiesData } = useQuery({
        queryKey: ["activities", sessionId],
        queryFn: () => client?.listActivities(`sessions/${sessionId}`, 100),
        enabled: !!client && !!sessionId,
        refetchInterval: 5000,
    });

    const activities = activitiesData?.activities || [];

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

    if (sessionLoading) {
        return (
            <div className="flex justify-center py-20">
                <Spinner className="h-8 w-8" />
            </div>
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
    const isActive = ["QUEUED", "PLANNING", "IN_PROGRESS", "AWAITING_PLAN_APPROVAL", "AWAITING_USER_FEEDBACK"].includes(
        session.state
    );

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
                    <a href={session.url} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" size="sm">
                            <ExternalLink className="h-4 w-4" />
                            Open in Jules
                        </Button>
                    </a>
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
                    {activities.length > 0 ? (
                        activities.map((activity) => (
                            <ActivityItem key={activity.id} activity={activity} />
                        ))
                    ) : (
                        <p className="text-white/50 text-center py-4">No activity yet</p>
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
        </div>
    );
}

function ActivityItem({ activity }: { activity: Activity }) {
    const Icon = ORIGINATOR_ICONS[activity.originator];
    const colorClass = ORIGINATOR_COLORS[activity.originator];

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
        <div className="flex gap-3">
            <div
                className={`h-8 w-8 rounded-full bg-white/5 flex items-center justify-center flex-shrink-0 ${colorClass}`}
            >
                <Icon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <span className="text-sm font-medium capitalize">{activity.originator}</span>
                    <span className="text-xs text-white/40">
                        {new Date(activity.createTime).toLocaleTimeString()}
                    </span>
                </div>
                <p className="text-sm text-white/70 mt-1">{activity.description}</p>

                {/* Plan Generated */}
                {activity.planGenerated && (
                    <div className="mt-2 p-3 rounded-lg bg-white/5 border border-white/10">
                        <p className="text-xs font-medium text-white/50 mb-2">Plan Steps:</p>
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
                {activity.artifacts?.length ? (
                    <div className="mt-2 space-y-2">
                        {activity.artifacts.map((artifact, index) => renderArtifact(artifact, index))}
                    </div>
                ) : null}
            </div>
        </div>
    );
}

function getDiffSummary(patch: string) {
    const lines = patch.split("\n");
    let additions = 0;
    let deletions = 0;
    let files = 0;

    lines.forEach((line) => {
        if (line.startsWith("diff --git")) {
            files += 1;
        } else if (line.startsWith("+++ ") || line.startsWith("--- ")) {
            return;
        } else if (line.startsWith("+")) {
            additions += 1;
        } else if (line.startsWith("-")) {
            deletions += 1;
        }
    });

    return {
        files,
        additions,
        deletions,
    };
}
