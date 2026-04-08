"use client";

import { Badge } from "@/components/ui/badge";
import {
  getOriginatorLabel,
  resolveActivityOriginator,
  type ActivityOriginator,
} from "@/lib/activity";

import type { AuditLogItem } from "../audit-types";

export type AuditLogEntryView = AuditLogItem & { _timestamp: number };

function badgeVariantForOriginator(
  originator: ActivityOriginator,
): "default" | "secondary" | "outline" {
  switch (originator) {
    case "user":
      return "default";
    case "system":
      return "secondary";
    case "bot":
      return "outline";
    default:
      return "secondary";
  }
}

export type AuditLogEntryCardProps = {
  activity: AuditLogEntryView;
  formatTimestamp: (timestamp: number) => string;
};

export function AuditLogEntryCard({
  activity,
  formatTimestamp,
}: AuditLogEntryCardProps) {
  const originator =
    activity.originator ?? resolveActivityOriginator(activity);
  const metadata = activity.parsedMetadata ?? {};
  const actor = activity.user?.name || activity.user?.email || "System";
  const actorEmail = activity.user?.email;
  const originatorLabel = getOriginatorLabel(originator);
  const originatorVariant = badgeVariantForOriginator(originator);

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 transition-all hover:bg-accent/40">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="capitalize">
          {activity.type.replace(/_/g, " ")}
        </Badge>
        <Badge variant="secondary" className="capitalize">
          {activity.action}
        </Badge>
        <Badge variant={originatorVariant}>{originatorLabel}</Badge>
        <span className="text-xs text-muted-foreground">
          {formatTimestamp(activity._timestamp)}
        </span>
      </div>

      <div className="flex flex-col gap-2 text-sm text-muted-foreground">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-foreground">{actor}</span>
          {actorEmail ? (
            <span className="text-xs text-muted-foreground">{actorEmail}</span>
          ) : null}
          <span className="text-xs text-muted-foreground">•</span>
          <span>
            {activity.entityType} {activity.entityId.slice(0, 10)}
          </span>
        </div>
        {Object.keys(metadata).length > 0 ? (
          <div className="flex flex-wrap gap-3 text-xs">
            {Object.entries(metadata)
              .slice(0, 4)
              .map(([key, value]) => (
                <span key={key}>
                  {key}: {String(value).slice(0, 40)}
                </span>
              ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
