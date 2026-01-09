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
    Copy,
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
    const pullRequestOutputs = session.outputs?.filter((output) => output.pullRequest) ?? [];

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

            {/* Output (PRs) */}
            {pullRequestOutputs.length > 0 && (
                <div className="space-y-3">
                    {pullRequestOutputs.map((output, index) => {
                        const pullRequest = output.pullRequest;
                        if (!pullRequest) return null;

                        const metadataItems = [
                            pullRequest.number ? { label: "Number", value: `#${pullRequest.number}` } : null,
                            pullRequest.state ? { label: "State", value: pullRequest.state } : null,
                            pullRequest.author ? { label: "Author", value: pullRequest.author } : null,
                            pullRequest.sourceBranch ? { label: "Source", value: pullRequest.sourceBranch } : null,
                            pullRequest.targetBranch ? { label: "Target", value: pullRequest.targetBranch } : null,
                            pullRequest.draft !== undefined
                                ? { label: "Draft", value: pullRequest.draft ? "Yes" : "No" }
                                : null,
                            pullRequest.createTime ? { label: "Created", value: new Date(pullRequest.createTime).toLocaleString() } : null,
                            pullRequest.updateTime ? { label: "Updated", value: new Date(pullRequest.updateTime).toLocaleString() } : null,
                            pullRequest.mergedAt ? { label: "Merged", value: new Date(pullRequest.mergedAt).toLocaleString() } : null,
                        ].filter(Boolean) as { label: string; value: string }[];

                        return (
                            <Card key={`${pullRequest.url}-${index}`} className="border-emerald-500/30 bg-emerald-500/5">
                                <CardContent className="p-4 space-y-3">
                                    <div className="flex items-center justify-between gap-4">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <GitPullRequest className="h-5 w-5 text-emerald-400" />
                                            <div className="min-w-0">
                                                <p className="font-medium truncate">{pullRequest.title}</p>
                                                <p className="text-xs text-white/40">
                                                    {pullRequestOutputs.length > 1 ? `Pull request ${index + 1}` : "Pull request"}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => void navigator.clipboard.writeText(pullRequest.url)}
                                            >
                                                <Copy className="h-4 w-4" />
                                                Copy PR URL
                                            </Button>
                                            <a href={pullRequest.url} target="_blank" rel="noopener noreferrer">
                                                <Button variant="outline" size="sm">
                                                    <ExternalLink className="h-4 w-4" />
                                                    View PR
                                                </Button>
                                            </a>
                                        </div>
                                    </div>

                                    {metadataItems.length > 0 && (
                                        <div className="grid gap-2 text-xs text-white/60 sm:grid-cols-2 lg:grid-cols-3">
                                            {metadataItems.map((item) => (
                                                <div key={item.label} className="flex items-center gap-2">
                                                    <span className="text-white/40">{item.label}:</span>
                                                    <span className="text-white/80">{item.value}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {pullRequest.description && (
                                        <details className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/70">
                                            <summary className="cursor-pointer text-white/60 hover:text-white/80">
                                                Description
                                            </summary>
                                            <div className="mt-2 whitespace-pre-wrap text-white/80">
                                                {pullRequest.description}
                                            </div>
                                        </details>
                                    )}
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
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
            </div>
        </div>
    );
}
