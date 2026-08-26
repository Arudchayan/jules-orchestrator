"use client";

import { ArrowLeft, ExternalLink, Play, Pause, Trash2, Download, Copy, RefreshCw, Send, MoreHorizontal, Bug, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SessionStatus } from "@/components/session-status";
import { getSessionId, type Session } from "@/modules/jules-bridge";
import { useAppStore } from "@/lib/store";
import { toast } from "sonner";
import {
    copyTextToClipboard,
    formatSessionAsJson,
    formatSessionAsMarkdown,
    getSessionExportFilename,
} from "../session-export";

// Optimization: Shared formatters to prevent parsing locale on render
// Using a stable locale string to prevent SSR/CSR hydration mismatches
const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric'
})

interface SessionHeaderProps {
    session: Session;
    isPaused: boolean;
    canPause: boolean;
    onResume: () => void;
    onPause: () => void;
    onDelete: () => void;
    onReply?: () => void;
    resumePending: boolean;
    pausePending: boolean;
}

function SessionTitleSection({ session }: { session: Session }) {
    return (
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
            <Button asChild variant="ghost" size="icon" className="shrink-0">
                <Link href="/inbox">
                    <ArrowLeft className="h-5 w-5" />
                    <span className="sr-only">Back to sessions</span>
                </Link>
            </Button>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <h1 className="min-w-0 max-w-full truncate text-xl font-bold sm:text-2xl">
                        {session.title || "Untitled Session"}
                    </h1>
                    <SessionStatus state={session.state} />
                    <code className="rounded-full border border-border/70 bg-muted/45 px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
                        {getSessionId(session).slice(0, 10)}
                    </code>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                    Created {dateTimeFormatter.format(Date.parse(session.createTime))}
                </p>
                {session.prompt ? (
                    <p className="mt-1.5 line-clamp-2 max-w-3xl text-xs leading-5 text-muted-foreground/90">
                        {session.prompt}
                    </p>
                ) : null}
            </div>
        </div>
    )
}

function StateAwareActions({
    session,
    isPaused,
    canPause,
    onResume,
    onPause,
    onDelete,
    onReply,
    resumePending,
    pausePending,
}: {
    session: Session
    isPaused: boolean
    canPause: boolean
    onResume: () => void
    onPause: () => void
    onDelete: () => void
    onReply?: () => void
    resumePending: boolean
    pausePending: boolean
}) {
    const debugMode = useAppStore((s) => s.debugMode);
    const setDebugMode = useAppStore((s) => s.setDebugMode);

    const isFailed = session.state === "FAILED";
    const primaryPullRequestUrl = session.outputs?.find((output) => output.pullRequest?.url)?.pullRequest?.url;
    const isCompleted = session.state === "COMPLETED";
    const isAwaitingFeedback = session.state === "AWAITING_USER_FEEDBACK" || session.state === "AWAITING_PLAN_APPROVAL";

    const handleExportJson = () => {
        const sessionId = getSessionId(session);
        const json = formatSessionAsJson(session);
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = getSessionExportFilename(sessionId);
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleCopyMarkdown = async () => {
        try {
            await copyTextToClipboard(formatSessionAsMarkdown(session));
            toast.success("Session copied", { description: "Markdown copied to clipboard." });
        } catch {
            toast.error("Copy failed", { description: "Unable to copy session details." });
        }
    };

    return (
        <>
            {/* State-aware primary actions */}
            {isFailed && (
                <Button
                    variant="default"
                    size="sm"
                    className="bg-destructive/90 hover:bg-destructive"
                    asChild
                >
                    <a
                        href={`https://jules.arudchayan.com/sessions/new?retry=${getSessionId(session)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Retry Session
                    </a>
                </Button>
            )}
            {isCompleted && primaryPullRequestUrl && (
                <Button variant="default" size="sm" asChild>
                    <a href={primaryPullRequestUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4 mr-2" />
                        View PR
                    </a>
                </Button>
            )}
            {isAwaitingFeedback && (
                <Button variant="default" size="sm" onClick={onReply}>
                    <Send className="h-4 w-4 mr-2" />
                    Reply
                </Button>
            )}

            {/* Generic actions */}
            {isPaused ? (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={onResume}
                    disabled={resumePending}
                >
                    <Play className="h-4 w-4 mr-2" />
                    {resumePending ? "Resuming..." : "Resume"}
                </Button>
            ) : canPause ? (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={onPause}
                    disabled={pausePending}
                >
                    <Pause className="h-4 w-4 mr-2" />
                    {pausePending ? "Pausing..." : "Pause"}
                </Button>
            ) : null}
            {session.url ? (
            <a href={session.url} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open in Jules
                </Button>
            </a>
            ) : null}
            <Button asChild variant="outline" size="sm" aria-label="Red-team this session">
                <Link href={`/adversarial?session=${encodeURIComponent(getSessionId(session))}`}>
                    <ShieldAlert className="h-4 w-4 mr-2" />
                    Red-team
                </Link>
            </Button>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon">
                        <MoreHorizontal className="h-4 w-4" />
                        <span className="sr-only">More session actions</span>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuCheckboxItem
                        checked={debugMode}
                        onCheckedChange={(checked) => setDebugMode(checked === true)}
                    >
                        <Bug className="h-4 w-4" />
                        Debug mode
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={handleExportJson}>
                        <Download className="h-4 w-4" />
                        Export JSON
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => void handleCopyMarkdown()}>
                        <Copy className="h-4 w-4" />
                        Copy Markdown
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onSelect={onDelete}
                    >
                        <Trash2 className="h-4 w-4" />
                        Delete session
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </>
    )
}

export function SessionHeader({
    session,
    isPaused,
    canPause,
    onResume,
    onPause,
    onDelete,
    onReply,
    resumePending,
    pausePending,
}: SessionHeaderProps) {
    return (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <SessionTitleSection session={session} />
            <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:max-w-[65%] lg:justify-end">
                <StateAwareActions
                    session={session}
                    isPaused={isPaused}
                    canPause={canPause}
                    onResume={onResume}
                    onPause={onPause}
                    pausePending={pausePending}
                    resumePending={resumePending}
                    onDelete={onDelete}
                    onReply={onReply}
                />
            </div>
        </div>
    );
}
