"use client";

import { User, Bot, Cog, ChevronDown, ChevronUp, Code, Terminal, Image as ImageIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useState, memo, type ComponentType } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type Activity, type Artifact, getJulesClient, getSessionId } from "@/modules/jules-bridge";
import { cn } from "@/lib/utils";
import { DiffViewer } from "./diff-viewer";
import { useAppStore } from "@/lib/store";
import { useRouter } from "next/navigation";
import { logger } from "@/lib/client-logger";

const MarkdownRenderer = dynamic(
  () => import("@/components/markdown-renderer").then((mod) => mod.MarkdownRenderer),
  {
    ssr: false,
    loading: () => <span className="text-muted-foreground animate-pulse">…</span>,
  },
);

// Optimization: Shared formatters to prevent parsing locale on render
// Using a stable locale string to prevent SSR/CSR hydration mismatches
const timeFormatter = new Intl.DateTimeFormat("en-US", { hour: '2-digit', minute: '2-digit' })
const numberFormatter = new Intl.NumberFormat("en-US")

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
    /** Client-only optimistic send status (pending | error). */
    optimisticStatus?: "pending" | "error";
    optimisticErrorMessage?: string;
    onOptimisticRetry?: () => void;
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

// eslint-disable-next-line complexity
function arePropsEqual(prev: ActivityItemProps, next: ActivityItemProps) {
    if (prev.activity.id !== next.activity.id) return false;
    if (prev.approvePending !== next.approvePending) return false;
    if (prev.canApprove !== next.canApprove) return false;
    if (prev.onApprovePlan !== next.onApprovePlan) return false;
    if (prev.onActivityClick !== next.onActivityClick) return false;
    if (prev.optimisticStatus !== next.optimisticStatus) return false;
    if (prev.optimisticErrorMessage !== next.optimisticErrorMessage) return false;
    if (prev.onOptimisticRetry !== next.onOptimisticRetry) return false;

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

function PlanBlock({
    plan,
    canApprove,
    approvePending,
    onApprovePlan,
}: {
    plan: NonNullable<Activity["planGenerated"]>["plan"];
    canApprove?: boolean;
    approvePending?: boolean;
    onApprovePlan?: () => void;
}) {
    return (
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
                {plan.steps.slice(0, 3).map((step, idx) => (
                    <li key={step.id} className="text-xs text-foreground/80 flex gap-2">
                        <span className="text-muted-foreground font-mono">{idx + 1}.</span>
                        <span>{step.title}</span>
                    </li>
                ))}
                {plan.steps.length > 3 && (
                    <li className="text-[10px] text-muted-foreground italic ml-6">
                        + {plan.steps.length - 3} more steps...
                    </li>
                )}
            </ol>
        </div>
    );
}

function ActivityBubble({
    activity,
    canApprove,
    approvePending,
    onApprovePlan,
    forking,
    handleFork,
    debugMode,
    isUser,
    isSystem,
    optimisticStatus,
    optimisticErrorMessage,
    onOptimisticRetry,
}: {
    activity: Activity;
    canApprove?: boolean;
    approvePending?: boolean;
    onApprovePlan?: () => void;
    forking: boolean;
    handleFork: (e: React.MouseEvent) => void;
    debugMode: boolean;
    isUser: boolean;
    isSystem: boolean;
    optimisticStatus?: "pending" | "error";
    optimisticErrorMessage?: string;
    onOptimisticRetry?: () => void;
}) {
    const hasOptimisticError = optimisticStatus === "error";
    return (
        <div
            className={cn(
                "group relative rounded-2xl px-4 py-3 transition-all duration-200 border",
                isUser
                    ? "bg-gradient-to-br from-primary/15 to-primary/5 border-primary/25 hover:from-primary/20 hover:to-primary/10 rounded-tr-none text-foreground shadow-token-sm"
                    : isSystem
                        ? "bg-muted/50 border-muted-foreground/10 hover:bg-muted/80 text-muted-foreground text-xs py-2 px-6 backdrop-blur-sm"
                        : "bg-card-gradient-muted border-border/80 hover:bg-accent rounded-tl-none text-foreground shadow-token-sm",
                hasOptimisticError && "border-destructive/60 bg-destructive/10",
                optimisticStatus === "pending" && "opacity-80"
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
                <PlanBlock
                    plan={activity.planGenerated.plan}
                    canApprove={canApprove}
                    approvePending={approvePending}
                    onApprovePlan={onApprovePlan}
                />
            )}

            {activity.sessionFailed && (
                <Badge variant="destructive" className="mt-2">
                    Failed: {activity.sessionFailed.reason}
                </Badge>
            )}

            {hasOptimisticError && (
                <div className="mt-3 flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <Badge variant="destructive">Failed to send</Badge>
                    {optimisticErrorMessage ? (
                        <span className="text-[10px] text-destructive/80">{optimisticErrorMessage}</span>
                    ) : null}
                    {onOptimisticRetry ? (
                        <Button size="sm" variant="outline" className="h-7 text-[10px]" onClick={onOptimisticRetry}>
                            Retry
                        </Button>
                    ) : null}
                </div>
            )}

            {optimisticStatus === "pending" && (
                <p className="mt-2 text-[10px] uppercase tracking-wider text-muted-foreground">Sending…</p>
            )}

            {debugMode && (
                <Button variant="ghost" size="sm" className="mt-2 h-6 text-[10px]" onClick={handleFork}>
                    {forking ? "Forking..." : "Debug Fork"}
                </Button>
            )}
        </div>
    );
}

function ActivityArtifacts({ artifacts, isUser }: { artifacts: Artifact[]; isUser: boolean }) {
    if (artifacts.length === 0) return null;

    return (
        <div className="mt-2 space-y-2 w-full max-w-xl">
            {artifacts.map((artifact, index) => (
                <CollapsibleArtifact
                    key={index}
                    artifact={artifact}
                    isUser={isUser}
                />
            ))}
        </div>
    );
}

function ActivityHeader({
    isUser,
    createTime,
    activityId,
    activityName,
    onActivityClick,
}: {
    isUser: boolean;
    createTime: string;
    activityId: string;
    activityName: string;
    onActivityClick: (id: string) => void;
}) {
    return (
        <div className="flex items-center gap-2 mb-1 px-1">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                {isUser ? "You" : "Jules"} • {timeFormatter.format(Date.parse(createTime))}
            </span>
            <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[10px]"
                onClick={() => onActivityClick(activityId)}
                aria-label={`Details for ${activityName}`}
            >
                Details
            </Button>
        </div>
    );
}

function createForkHandler(
    client: ReturnType<typeof getJulesClient>,
    activity: Activity,
    router: ReturnType<typeof useRouter>,
    setForking: (forking: boolean) => void,
) {
    return async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!client) return;
        setForking(true);
        try {
            const newSession = await client.createSession({
                prompt: activity.userMessaged?.userMessage || "Forked Session",
                title: `Fork of ${activity.id.slice(0, 6)}`,
                sourceContext: { source: "unknown" },
            });
            router.push(`/sessions/${getSessionId(newSession)}`);
        } catch (err) {
            logger.error({ err }, "Failed to fork");
        } finally {
            setForking(false);
        }
    };
}

export const ActivityItem = memo(function ActivityItem({
    activity,
    onApprovePlan,
    approvePending,
    canApprove,
    onActivityClick,
    optimisticStatus,
    optimisticErrorMessage,
    onOptimisticRetry,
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
    const handleFork = createForkHandler(client, activity, router, setForking);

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
                        "bg-primary/10 border-primary/30 text-primary"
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
                        <ActivityHeader
                            isUser={isUser}
                            createTime={activity.createTime}
                            activityId={activity.id}
                            activityName={activity.name}
                            onActivityClick={onActivityClick}
                        />
                    )}

                    {/* Bubble */}
                    <ActivityBubble
                        activity={activity}
                        canApprove={canApprove}
                        approvePending={approvePending}
                        onApprovePlan={onApprovePlan}
                        forking={forking}
                        handleFork={handleFork}
                        debugMode={debugMode}
                        isUser={isUser}
                        isSystem={isSystem}
                        optimisticStatus={optimisticStatus}
                        optimisticErrorMessage={optimisticErrorMessage}
                        onOptimisticRetry={onOptimisticRetry}
                    />

                    {/* Artifacts */}
                    <ActivityArtifacts artifacts={artifacts} isUser={isUser} />
                </div>
            </div>
        </div>
    );
}, arePropsEqual);

function resolveArtifactMeta(artifact: Artifact): { title: string; Icon: ComponentType<{ className?: string }> } {
    if (artifact.bashOutput) return { title: "Bash Output", Icon: Terminal };
    if (artifact.changeSet) return { title: "Changes", Icon: Code };
    if (artifact.media) return { title: "Media", Icon: ImageIcon };
    return { title: "Artifact", Icon: Code };
}

function ArtifactContent({ artifact }: { artifact: Artifact }) {
    return (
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
    );
}

function CollapsibleArtifact({ artifact, isUser }: { artifact: Artifact, isUser: boolean }) {
    const [isOpen, setIsOpen] = useState(false);
    const { title, Icon } = resolveArtifactMeta(artifact);

    return (
        <div className={cn(
            "rounded-xl border bg-card overflow-hidden transition-all duration-300",
            isOpen ? "max-h-[1000px]" : "max-h-10 shadow-sm",
            isUser ? "ml-auto" : "mr-auto"
        )}>
            <button
                type="button"
                aria-expanded={isOpen}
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
            {isOpen && <ArtifactContent artifact={artifact} />}
        </div>
    );
}
