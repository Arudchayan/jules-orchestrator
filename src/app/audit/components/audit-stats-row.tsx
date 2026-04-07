"use client";

import { useMemo } from "react";
import {
  Activity as ActivityIcon,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";

import { useGlobalNow } from "@/hooks/use-global-now";
import { Card, CardContent } from "@/components/ui/card";
import type { AuditLogItem } from "../audit-types";

function Last24HoursStat({
  visibleLogs,
}: {
  visibleLogs: (AuditLogItem & { _timestamp: number })[];
}) {
  const now = useGlobalNow();

  const count = useMemo(() => {
    let last24HoursCount = 0;
    const twentyFourHoursAgo = now - 24 * 60 * 60 * 1000;
    for (const activity of visibleLogs) {
      if (activity._timestamp > twentyFourHoursAgo) {
        last24HoursCount++;
      }
    }
    return last24HoursCount;
  }, [now, visibleLogs]);

  return <p className="text-2xl font-bold">{count}</p>;
}

export type AuditStatsRowProps = {
  total: number;
  uniqueActors: number;
  visibleLogs: (AuditLogItem & { _timestamp: number })[];
};

export function AuditStatsRow({
  total,
  uniqueActors,
  visibleLogs,
}: AuditStatsRowProps) {
  return (
    <div className="grid grid-cols-3 gap-2 md:gap-4">
      <Card>
        <CardContent className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-2xl font-bold">{total}</p>
            <p className="text-xs text-muted-foreground">Events in view</p>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <UserIcon className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-2xl font-bold">{uniqueActors}</p>
            <p className="text-xs text-muted-foreground">Unique actors</p>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10">
            <ActivityIcon className="h-5 w-5 text-accent" />
          </div>
          <div>
            <Last24HoursStat visibleLogs={visibleLogs} />
            <p className="text-xs text-muted-foreground">Last 24 hours</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
