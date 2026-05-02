"use client";

import { User, Bot, Cog, ChevronDown, ChevronUp, Code, Terminal, Image as ImageIcon } from "lucide-react";
import { useState, memo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type Activity, type Artifact, getJulesClient, getSessionId } from "@/lib/jules-api";
import { cn } from "@/lib/utils";
import { DiffViewer } from "./diff-viewer";
import { useAppStore } from "@/lib/store";
import { useRouter } from "next/navigation";
import { MarkdownRenderer } from "@/components/markdown-renderer";

// Optimization: Shared formatters to prevent parsing locale on render
const timeFormatter = new Intl.DateTimeFormat([], { hour: '2-digit', minute: '2-digit' })
const numberFormatter = new Intl.NumberFormat()

const ORIGINATOR_ICONS = {
    user: User,
    agent: Bot,
    system: Cog,
} as const;

interface ActivityItemProps {
    activity: Activity;
    onApprovePlan?: () => void;
    approvePending?: boolean;
    canApprove?: boolean;
    onActivityClick: (id: string) => void;
}

function getArtifactFingerprint(artifact: Artifact): string {
    const changeSet = artifact.changeSet
        ? `${artifact.changeSet.source ?? ""}|${artifact.changeSet.gitPatch?.unidiffPatch ?? ""}`
        : "";
    const bashOutput = artifact.bashOutput
        ? `${artifact.bashOutput.command ?? ""}|${artifact.bashOutput.exitCode ?? ""}|${artifact.bashOutput.output ?? ""}`
        : "";
    const media = artifact.media
        ? `${artifact.media.mimeType}|${artifact.media.data.length}|${artifact.media.data.slice(0, 64)}`
        : "";

    return `${changeSet}::${bashOutput}::${media}`;
}

function arePropsEqual(prev: ActivityItemProps, next: ActivityItemProps) {
    if (prev.activity.id !== next.activity.id) return false;
    if (prev.approvePending !== next.approvePending) return false;
    if (prev.canApprove !== next.canApprove) return false;
    if (prev.onApprovePlan !== next.onApprovePlan) return false;
    if (prev.onActivityClick !== next.onActivityClick) return false;

    // Check mutable fields
    if (prev.activity.planApproved?.planId !== next.activity.planApproved?.planId) return false;
    if (prev.activity.description !== next.activity.description) return false;
    const prevArtifacts = prev.activity.artifacts ?? [];
    const nextArtifacts = next.activity.artifacts ?? [];
    if (prevArtifacts.length !== nextArtifacts.length) return false;
    for (let index = 0; index < prevArtifacts.length; index += 1) {
        if (getArtifactFingerprint(prevArtifacts[index]) !== getArtifactFingerprint(nextArtifacts[index])) {
            return false;
        }
    }

    // Check message content updates
    if (prev.activity.userMessaged?.userMessage !== next.activity.userMessaged?.userMessage) return false;
    if (prev.activity.agentMessaged?.agentMessage !== next.activity.agentMessaged?.agentMessage) return false;
    if (prev.activity.sessionFailed?.reason !== next.activity.sessionFailed?.reason) return false;

    return true;
}

export const ActivityItem = memo(function ActivityItem({
    activity,
    onApprovePlan,
    approvePending,
    canApprove,
    onActivityClick,
}: ActivityItemProps) {
    const isUser = activity.originator === "user";
    const isSystem = activity.originator === "system";
    const Icon = ORIGINATOR_ICONS[activity.originator];
    const artifacts = activity.artifacts ?? [];

    // Time Travel / Debugging
    const debugMode = useAppStore((s) => s.debugMode);
    const router = useRouter();
    const client = getJulesClient();
    const [forking, setForking] = useState(false);

    // handleFork is intentionally unused for now (future time-travel feature)
    const handleFork = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!client) return;
        setForking(true);
        try {
            // Create a new session with the prompt from this message
            // Ideally we'd hydrate full history, but for now we restart context
            // In a real implementation we would pass a parentSessionId or similar
            const newSession = await client.createSession({
                prompt: activity.userMessaged?.userMessage || "Forked Session",
                title: `Fork of ${activity.id.slice(0, 6)}`,
                sourceContext: { source: "unknown" }, // Should infer from current session really
            });
            router.push(`/sessions/${getSessionId(newSession)}`);
        } catch (err) {
            console.error("Failed to fork", err);
        } finally {
            setForking(false);
        }
    };

    return (
        <div
            id={`activity-${activity.id}`}
            className={cn(
            "flex w-full mb-6 animate-in slide-in-from-bottom-2 duration-300",
            isUser ? "justify-end" : "justify-start",
            isSystem && "justify-center"
        )}
        >
            <div className={cn(
                "flex max-w-[85%] gap-3",
                isUser ? "flex-row-reverse" : "flex-row",
                isSystem && "max-w-[70%]"
            )}>
                {/* Avatar */}
                {!isSystem && (
                    <div className={cn(
                        "h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 border shadow-sm",
                        isUser
                            ? "bg-primary/10 border-primary/30 text-primary"
                            : "bg-primary/10 border-primary/30 text-primary"
                    )}>
                        <Icon className="h-4 w-4" />
                    </div>
                )}

                <div className={cn(
                    "flex flex-col max-w-full",
                    isUser ? "items-end" : "items-start",
                    isSystem && "items-center"
                )}>
                    {/* Timestamp & Name */}
                    {!isSystem && (
                        <div className="flex items-center gap-2 mb-1 px-1">
                            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                                {isUser ? "You" : "Jules"} • {timeFormatter.format(Date.parse(activity.createTime))}
                            </span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2 text-[10px]"
                                onClick={() => onActivityClick(activity.id)}
                                aria-label="Open activity details"
                            >
                                Jump
                            </Button>
                        </div>
                    )}

                    {/* Bubble */}
                    <div
                        className={cn(
                            "group relative rounded-2xl px-4 py-3 transition-all duration-200 border",
                            isUser
                                ? "bg-primary/10 border-primary/20 hover:bg-primary/20 rounded-tr-none text-foreground shadow-sm"
                                : isSystem
                                    ? "bg-muted/50 border-muted-foreground/10 hover:bg-muted/80 text-muted-foreground text-xs py-2 px-6 backdrop-blur-sm"
                                    : "bg-card border-border hover:bg-accent rounded-tl-none text-foreground shadow-sm"
                        )}
                    >
                        <MarkdownRenderer className={cn(isSystem && "text-center")}>
                            {activity.description}
                        </MarkdownRenderer>

                        {/* Special Content */}
                        {activity.userMessaged && (
                            <div className="mt-2 text-foreground/90">
                                <MarkdownRenderer>{activity.userMessaged.userMessage}</MarkdownRenderer>
                            </div>
                        )}
                        {activity.agentMessaged && (
                            <div className="mt-2 text-foreground/90">
                                <MarkdownRenderer>{activity.agentMessaged.agentMessage}</MarkdownRenderer>
                            </div>
                        )}

                        {activity.planGenerated && (
                            <div className="mt-3 p-3 rounded-xl bg-muted/30 border border-border space-y-3" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-tight">Proposed Plan</span>
                                    {canApprove && (
                                        <Button
                                            size="sm"
                                            variant="secondary"
                                            onClick={onApprovePlan}
                                            disabled={approvePending}
                                            className="h-7 text-[10px]"
                                        >
                                            {approvePending ? "Approving..." : "Approve Plan"}
                                        </Button>
                                    )}
                                </div>
                                <ol className="space-y-2">
                                    {activity.planGenerated.plan.steps.slice(0, 3).map((step, idx) => (
                                        <li key={step.id} className="text-xs text-foreground/80 flex gap-2">
                                            <span className="text-muted-foreground font-mono">{idx + 1}.</span>
                                            <span>{step.title}</span>
                                        </li>
                                    ))}
                                    {activity.planGenerated.plan.steps.length > 3 && (
                                        <li className="text-[10px] text-muted-foreground italic ml-6">
                                            + {activity.planGenerated.plan.steps.length - 3} more steps...
                                        </li>
                                    )}
                                </ol>
                            </div>
                        )}

                        {activity.sessionFailed && (
                            <Badge variant="destructive" className="mt-2">
                                Failed: {activity.sessionFailed.reason}
                            </Badge>
                        )}

                        {debugMode && (
                            <Button variant="ghost" size="sm" className="mt-2 h-6 text-[10px]" onClick={handleFork}>
                                {forking ? "Forking..." : "Debug Fork"}
                            </Button>
                        )}
                    </div>

                    {/* Artifacts */}
                    {artifacts.length > 0 && (
                        <div className="mt-2 space-y-2 w-full max-w-xl">
                            {artifacts.map((artifact, index) => (
                                <CollapsibleArtifact
                                    key={index}
                                    artifact={artifact}
                                    isUser={isUser}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}, arePropsEqual);

function CollapsibleArtifact({ artifact, isUser }: { artifact: Artifact, isUser: boolean }) {
    const [isOpen, setIsOpen] = useState(false);

    const title = artifact.bashOutput ? "Bash Output" : artifact.changeSet ? "Changes" : artifact.media ? "Media" : "Artifact";
    const Icon = artifact.bashOutput ? Terminal : artifact.changeSet ? Code : ImageIcon;

    return (
        <div className={cn(
            "rounded-xl border bg-card overflow-hidden transition-all duration-300",
            isOpen ? "max-h-[1000px]" : "max-h-10 shadow-sm",
            isUser ? "ml-auto" : "mr-auto"
        )}>
            <button
                onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
                className="w-full flex items-center justify-between px-3 py-2 hover:bg-accent transition-colors text-xs font-medium text-muted-foreground"
            >
                <div className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    <span>{title}</span>
                    {artifact.bashOutput && (
                        <Badge variant={artifact.bashOutput.exitCode === 0 ? "secondary" : "destructive"} className="h-4 px-1 text-[8px]">
                            {artifact.bashOutput.exitCode}
                        </Badge>
                    )}
                </div>
                {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {isOpen && (
                <div className="p-3 bg-muted/30 border-t animate-in fade-in zoom-in-95 duration-200">
                    {artifact.bashOutput && (
                        <div className="space-y-2">
                            <div className="rounded-md bg-black/80 dark:bg-background/40 p-2 font-mono text-[10px]">
                                <span className="text-primary mr-2">$</span>
                                <span className="text-foreground/90">{artifact.bashOutput.command}</span>
                            </div>
                            <pre className="whitespace-pre-wrap text-[10px] text-muted-foreground font-mono overflow-x-auto max-h-60 custom-scrollbar">
                                {artifact.bashOutput.output || "No output"}
                            </pre>
                        </div>
                    )}
                    {artifact.changeSet && (
                        <div className="space-y-2">
                            <p className="text-[10px] text-muted-foreground italic break-all">{artifact.changeSet.source}</p>
                            {artifact.changeSet.gitPatch?.unidiffPatch && (
                                <DiffViewer diff={artifact.changeSet.gitPatch.unidiffPatch} className="max-h-96" />
                            )}
                        </div>
                    )}
                    {artifact.media && (
                        <div className="flex flex-col items-center gap-2">
                            {artifact.media.mimeType.startsWith("image/") ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                    src={`data:${artifact.media.mimeType};base64,${artifact.media.data}`}
                                    alt="Artifact content"
                                    className="max-h-80 w-auto rounded-lg shadow-lg border"
                                />
                            ) : (
                                <div className="text-xs text-muted-foreground p-4 bg-muted/30 rounded-lg border">
                                    Media: {artifact.media.mimeType} ({numberFormatter.format(artifact.media.data.length)} bytes)
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
