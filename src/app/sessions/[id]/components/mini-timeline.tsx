"use client";

import { memo, useMemo } from "react";
import { Code, Image as ImageIcon, Terminal } from "lucide-react";

import { type Activity } from "@/lib/jules-api";
import { cn } from "@/lib/utils";

// Optimization: Shared formatters to prevent parsing locale on render
const timeFormatter = new Intl.DateTimeFormat([], {
  hour: "2-digit",
  minute: "2-digit",
})

type TimelineEventType = "diff" | "terminal" | "media";

type TimelineEvent = {
  activityId: string;
  type: TimelineEventType;
  time: string;
};

const EVENT_STYLES: Record<
  TimelineEventType,
  { label: string; Icon: typeof Code; className: string }
> = {
  diff: {
    label: "Diff",
    Icon: Code,
    className: "text-primary dark:text-primary border-primary/30 bg-primary/10",
  },
  terminal: {
    label: "Terminal",
    Icon: Terminal,
    className: "text-accent dark:text-accent border-accent/30 bg-accent/10",
  },
  media: {
    label: "Media",
    Icon: ImageIcon,
    className: "text-primary dark:text-primary border-primary/40 bg-primary/15",
  },
};

interface MiniTimelineProps {
  activities: Activity[];
  onJump: (activityId: string) => void;
}

export const MiniTimeline = memo(function MiniTimeline({ activities, onJump }: MiniTimelineProps) {
  const { events, diffsCount, terminalsCount, mediaCount } = useMemo(() => {
    const collected: TimelineEvent[] = [];
    let diffsCount = 0;
    let terminalsCount = 0;
    let mediaCount = 0;

    activities.forEach((activity) => {
      const artifacts = activity.artifacts ?? [];
      artifacts.forEach((artifact) => {
        if (artifact.changeSet) {
          diffsCount++;
          collected.push({
            activityId: activity.id,
            type: "diff",
            time: activity.createTime,
          });
        }
        if (artifact.bashOutput) {
          terminalsCount++;
          collected.push({
            activityId: activity.id,
            type: "terminal",
            time: activity.createTime,
          });
        }
        if (artifact.media) {
          mediaCount++;
          collected.push({
            activityId: activity.id,
            type: "media",
            time: activity.createTime,
          });
        }
      });
    });

    return {
      events: collected.sort((a, b) => (a.time > b.time ? 1 : a.time < b.time ? -1 : 0)),
      diffsCount,
      terminalsCount,
      mediaCount,
    };
  }, [activities]);

  if (events.length === 0) return null;

  return (
    <div className="px-4 lg:px-6 pt-4">
      <div className="rounded-xl border bg-card/60 backdrop-blur-sm px-4 py-3 shadow-sm">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Key Events
            </p>
            <p className="text-xs text-muted-foreground">
              Jump to diffs, terminals, and media moments.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{diffsCount} diffs</span>
            <span>•</span>
            <span>{terminalsCount} terminals</span>
            <span>•</span>
            <span>{mediaCount} media</span>
          </div>
        </div>
        <div className="mt-3 -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
          {events.map((event, index) => {
            const style = EVENT_STYLES[event.type];
            const label = `${style.label} • ${timeFormatter.format(Date.parse(event.time))}`;
            return (
              <button
                key={`${event.activityId}-${event.type}-${index}`}
                type="button"
                onClick={() => onJump(event.activityId)}
                title={label}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition hover:bg-muted",
                  style.className
                )}
              >
                <style.Icon className="h-3.5 w-3.5" />
                <span>{style.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});
