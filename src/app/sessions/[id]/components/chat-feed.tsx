"use client";

import { useEffect, useRef, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { type Activity } from "@/lib/jules-api";
import { ActivityItem } from "./activity-item";
import { Spinner } from "@/components/ui/spinner";
import { ChevronDown, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";

import type { OptimisticMeta } from "../optimistic-activity";

interface ChatFeedProps {
    activities: Activity[];
    isLoadingMore: boolean;
    hasMore: boolean;
    onLoadMore: () => void;
    onApprovePlan: () => void;
    approvePending: boolean;
    canApprove: boolean;
    onActivityClick: (id: string) => void;
    optimisticMeta?: Record<string, OptimisticMeta>;
    onOptimisticRetry?: (activityId: string) => void;
}

export function ChatFeed({
    activities,
    isLoadingMore,
    hasMore,
    onLoadMore,
    onApprovePlan,
    approvePending,
    canApprove,
    onActivityClick,
    optimisticMeta,
    onOptimisticRetry,
}: ChatFeedProps) {
    const observerTarget = useRef<HTMLDivElement>(null);
    const scrollBottomRef = useRef<HTMLDivElement>(null);
    const lastActivityId = useRef<string | null>(null);
    const [showActivityLog, setShowActivityLog] = useState(false);

    // Sort activities by time (oldest first for display)
    const sortedActivities = useMemo(() => {
        return activities
            .map((activity) => ({ activity, timeMs: Date.parse(activity.createTime) }))
            .sort((a, b) => a.timeMs - b.timeMs)
            .map((wrapper) => wrapper.activity);
    }, [activities]);

    const visibleActivities = useMemo(() => {
        if (showActivityLog) return sortedActivities;
        return sortedActivities.filter((activity) =>
            activity.userMessaged ||
            activity.agentMessaged ||
            activity.planGenerated ||
            activity.sessionFailed ||
            (activity.artifacts?.length ?? 0) > 0
        );
    }, [showActivityLog, sortedActivities]);

    const hiddenActivityCount = sortedActivities.length - visibleActivities.length;

    // Intersection observer for loading more older history
    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasMore && !isLoadingMore) {
                    onLoadMore();
                }
            },
            { threshold: 0.1, rootMargin: "200px" }
        );

        if (observerTarget.current) {
            observer.observe(observerTarget.current);
        }

        return () => observer.disconnect();
    }, [hasMore, isLoadingMore, onLoadMore]);

    // Auto-scroll to bottom only when new activities are added to the end
    useEffect(() => {
        const latest = sortedActivities[sortedActivities.length - 1];
        if (latest && latest.id !== lastActivityId.current) {
            lastActivityId.current = latest.id;
            scrollBottomRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [sortedActivities]);

    return (
        <div className="flex-1 flex flex-col min-h-0 relative">
            <div className="flex-1 overflow-y-auto custom-scrollbar px-4 lg:px-8 py-6">
                {/* Infinite Scroll Trigger */}
                <div ref={observerTarget} className="h-10 w-full flex justify-center items-center mb-8">
                    {isLoadingMore ? (
                        <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                            <Spinner className="h-3 w-3" />
                            <span>Loading history...</span>
                        </div>
                    ) : hasMore ? (
                        <div className="h-1 w-full" />
                    ) : visibleActivities.length > 0 ? (
                        <span className="w-full border-t border-border pt-4 text-center text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
                            Session Commenced
                        </span>
                    ) : null}
                </div>

                {/* Activity List */}
                <div className="flex flex-col">
                    {hiddenActivityCount > 0 && (
                        <div className="mb-4 flex justify-center">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 rounded-full text-xs"
                                onClick={() => setShowActivityLog(true)}
                            >
                                <ChevronDown className="mr-2 h-3.5 w-3.5" />
                                Show {hiddenActivityCount} activity {hiddenActivityCount === 1 ? "event" : "events"}
                            </Button>
                        </div>
                    )}
                    {visibleActivities.map((activity) => {
                        const meta = optimisticMeta?.[activity.id]
                        return (
                        <div
                            key={activity.id}
                            style={{ contentVisibility: "auto", containIntrinsicSize: "0 200px" } as CSSProperties}
                        >
                            <ActivityItem
                                activity={activity}
                                onApprovePlan={onApprovePlan}
                                approvePending={approvePending}
                                canApprove={canApprove}
                                onActivityClick={onActivityClick}
                                optimisticStatus={meta?.status}
                                optimisticErrorMessage={meta?.errorMessage}
                                onOptimisticRetry={
                                    meta?.status === "error" && onOptimisticRetry
                                        ? () => onOptimisticRetry(activity.id)
                                        : undefined
                                }
                            />
                        </div>
                        )
                    })}
                </div>

                {/* Empty State */}
                {visibleActivities.length === 0 && !isLoadingMore && (
                    <div className="flex flex-col items-center justify-center py-32 text-center">
                        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                            <MessageSquare className="h-8 w-8 text-muted-foreground" />
                        </div>
                        <h3 className="mb-2 text-lg font-medium text-foreground">No activity recorded</h3>
                        <p className="max-w-xs px-6 text-sm text-muted-foreground">
                            Waiting for the first activity event from Jules Orchestrator.
                        </p>
                    </div>
                )}

                <div ref={scrollBottomRef} className="h-1 w-full" />
            </div>
        </div>
    );
}
