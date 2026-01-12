"use client";

import { ArrowLeft, ExternalLink, Play, Pause, Trash2 } from "lucide-react";
import Link from "next/link";
import { Button, SessionStatus } from "@/components/ui";
import { type Session } from "@/lib/jules-api";
import { useAppStore } from "@/lib/store";
import { Bug } from "lucide-react";

interface SessionHeaderProps {
    session: Session;
    isPaused: boolean;
    canPause: boolean;
    onResume: () => void;
    onPause: () => void;
    onDelete: () => void;
    resumePending: boolean;
    pausePending: boolean;
}

export function SessionHeader({
    session,
    isPaused,
    canPause,
    onResume,
    onPause,
    onDelete,
    resumePending,
    pausePending,
}: SessionHeaderProps) {
    const { debugMode, setDebugMode } = useAppStore();

    return (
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
                        onClick={onResume}
                        disabled={resumePending}
                    >
                        <Play className="h-4 w-4 mr-2" />
                        {resumePending ? "Resuming..." : "Resume"}
                    </Button>
                ) : (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={onPause}
                        disabled={!canPause || pausePending}
                    >
                        <Pause className="h-4 w-4 mr-2" />
                        {pausePending ? "Pausing..." : "Pause"}
                    </Button>
                )}
                <Button
                    variant={debugMode ? "default" : "outline"}
                    size="sm"
                    onClick={() => setDebugMode(!debugMode)}
                    className={debugMode ? "bg-amber-600 hover:bg-amber-700 border-amber-500" : ""}
                    title="Toggle Debug Mode"
                >
                    <Bug className="h-4 w-4 mr-2" />
                    {debugMode ? "Debug On" : "Debug"}
                </Button>

                <a href={session.url} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm">
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Open in Jules
                    </Button>
                </a>
                <Button
                    variant="destructive"
                    size="sm"
                    onClick={onDelete}
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}
