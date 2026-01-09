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
    Modal,
} from "@/components/ui";
import { getJulesClient, type Activity } from "@/lib/jules-api";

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
    const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);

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
                            <ActivityItem
                                key={activity.id}
                                activity={activity}
                                onClick={() => setSelectedActivityId(activity.id)}
                            />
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
    onClick,
}: {
    activity: Activity;
    onClick: () => void;
}) {
    const Icon = ORIGINATOR_ICONS[activity.originator];
    const colorClass = ORIGINATOR_COLORS[activity.originator];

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
