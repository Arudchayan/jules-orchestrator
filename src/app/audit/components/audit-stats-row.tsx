"use client";

import {
  Activity as ActivityIcon,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

export type AuditStatsRowProps = {
  total: number;
  uniqueActors: number;
  last24Hours: number;
};

export function AuditStatsRow({
  total,
  uniqueActors,
  last24Hours,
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
            <p className="text-2xl font-bold">{last24Hours}</p>
            <p className="text-xs text-muted-foreground">Last 24 hours</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
