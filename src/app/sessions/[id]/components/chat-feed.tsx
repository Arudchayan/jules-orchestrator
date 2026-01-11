"use client";

import { useEffect, useRef, useMemo } from "react";
import { type Activity } from "@/lib/jules-api";
import { ActivityItem } from "./activity-item";
import { Spinner } from "@/components/ui";
import { MessageSquare } from "lucide-react";

interface ChatFeedProps {
    activities: Activity[];
    isLoadingMore: boolean;
    hasMore: boolean;
    onLoadMore: () => void;
    onApprovePlan: () => void;
    approvePending: boolean;
    canApprove: boolean;
    onActivityClick: (id: string) => void;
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
}: ChatFeedProps) {
    const observerTarget = useRef<HTMLDivElement>(null);
    const scrollBottomRef = useRef<HTMLDivElement>(null);
    const lastActivityId = useRef<string | null>(null);

    // Sort activities by time (oldest first for display)
    const sortedActivities = useMemo(() => {
        return [...activities].sort((a, b) =>
            new Date(a.createTime).getTime() - new Date(b.createTime).getTime()
        );
    }, [activities]);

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
                        <div className="flex items-center gap-2 text-white/30 text-[10px] uppercase tracking-wider">
                            <Spinner className="h-3 w-3" />
                            <span>Loading history...</span>
                        </div>
                    ) : hasMore ? (
                        <div className="h-1 w-full" />
                    ) : sortedActivities.length > 0 ? (
                        <span className="text-[10px] text-white/10 uppercase tracking-[0.2em] font-medium border-t border-white/5 pt-4 w-full text-center">
                            Session Commenced
                        </span>
                    ) : null}
                </div>

                {/* Activity List */}
                <div className="flex flex-col">
                    {sortedActivities.map((activity) => (
                        <ActivityItem
                            key={activity.id}
                            activity={activity}
                            onApprovePlan={onApprovePlan}
                            approvePending={approvePending}
                            canApprove={canApprove}
                            onClick={() => onActivityClick(activity.id)}
                        />
                    ))}
                </div>

                {/* Empty State */}
                {sortedActivities.length === 0 && !isLoadingMore && (
                    <div className="flex flex-col items-center justify-center py-32 text-center opacity-40">
                        <div className="h-16 w-16 rounded-full bg-white/5 flex items-center justify-center mb-6">
                            <MessageSquare className="h-8 w-8 text-white/40" />
                        </div>
                        <h3 className="text-lg font-medium text-white/80 mb-2">No activity recorded</h3>
                        <p className="text-sm text-white/50 max-w-xs px-6">
                            Waiting for the first activity event from Jules Orchestrator.
                        </p>
                    </div>
                )}

                <div ref={scrollBottomRef} className="h-1 w-full" />
            </div>
        </div>
    );
}
