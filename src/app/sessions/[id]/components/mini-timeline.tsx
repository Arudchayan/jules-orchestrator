"use client";

import { useMemo } from "react";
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
    className: "text-sky-500/80 border-sky-500/30 bg-sky-500/10",
  },
  terminal: {
    label: "Terminal",
    Icon: Terminal,
    className: "text-amber-500/80 border-amber-500/30 bg-amber-500/10",
  },
  media: {
    label: "Media",
    Icon: ImageIcon,
    className: "text-emerald-500/80 border-emerald-500/30 bg-emerald-500/10",
  },
};

interface MiniTimelineProps {
  activities: Activity[];
  onJump: (activityId: string) => void;
}

export function MiniTimeline({ activities, onJump }: MiniTimelineProps) {
  const events = useMemo(() => {
    const collected: TimelineEvent[] = [];
    activities.forEach((activity) => {
      const artifacts = activity.artifacts ?? [];
      artifacts.forEach((artifact) => {
        if (artifact.changeSet) {
          collected.push({
            activityId: activity.id,
            type: "diff",
            time: activity.createTime,
          });
        }
        if (artifact.bashOutput) {
          collected.push({
            activityId: activity.id,
            type: "terminal",
            time: activity.createTime,
          });
        }
        if (artifact.media) {
          collected.push({
            activityId: activity.id,
            type: "media",
            time: activity.createTime,
          });
        }
      });
    });
    return collected.sort(
      (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()
    );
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
            <p className="text-[11px] text-muted-foreground/70">
              Jump to diffs, terminals, and media moments.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground/70">
            <span>{events.filter((event) => event.type === "diff").length} diffs</span>
            <span>•</span>
            <span>
              {events.filter((event) => event.type === "terminal").length} terminals
            </span>
            <span>•</span>
            <span>{events.filter((event) => event.type === "media").length} media</span>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
          {events.map((event, index) => {
            const style = EVENT_STYLES[event.type];
            const label = `${style.label} • ${timeFormatter.format(new Date(event.time))}`;
            return (
              <button
                key={`${event.activityId}-${event.type}-${index}`}
                type="button"
                onClick={() => onJump(event.activityId)}
                title={label}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium transition hover:bg-muted",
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
}
