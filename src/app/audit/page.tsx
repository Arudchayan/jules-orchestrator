"use client";

import { useEffect, useMemo, useState } from "react";
import { ClipboardList } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type ActivityLogItem = {
  id: string;
  type: string;
  action: string;
  entityType: string;
  entityId: string;
  userId: string | null;
  sessionId: string | null;
  createdAt: string;
}

type OperatorEventItem = {
  id: string;
  type: string;
  userId: string | null;
  sessionId: string | null;
  createdAt: string;
}

type AuditResponse = {
  activityLogs: ActivityLogItem[];
  operatorEvents: OperatorEventItem[];
}

type AuditRow = {
  id: string;
  source: "ActivityLog" | "OperatorEvent";
  label: string;
  detail: string;
  sessionId: string | null;
  createdAt: string;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function AuditPage() {
  const [data, setData] = useState<AuditResponse>({ activityLogs: [], operatorEvents: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadAudit() {
      setIsLoading(true);
      setError("");
      try {
        const response = await fetch("/api/audit", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load audit events.");
        const nextData = (await response.json()) as AuditResponse;
        if (!cancelled) setData(nextData);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load audit events.");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadAudit();

    return () => {
      cancelled = true;
    };
  }, []);

  const rows = useMemo<AuditRow[]>(() => {
    const activityRows = data.activityLogs.map((log) => ({
      id: log.id,
      source: "ActivityLog" as const,
      label: `${log.type}:${log.action}`,
      detail: `${log.entityType} ${log.entityId}`,
      sessionId: log.sessionId,
      createdAt: log.createdAt,
    }));
    const operatorRows = data.operatorEvents.map((event) => ({
      id: event.id,
      source: "OperatorEvent" as const,
      label: event.type,
      detail: event.userId ? `user ${event.userId}` : "system",
      sessionId: event.sessionId,
      createdAt: event.createdAt,
    }));

    return [...activityRows, ...operatorRows].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
  }, [data.activityLogs, data.operatorEvents]);

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Audit"
        eyebrow="Operations"
        description="Recent ActivityLog and OperatorEvent records for operator visibility."
      />

      {error ? (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Recent audit events</CardTitle>
          <CardDescription>Loaded from GET /api/audit without a feature flag.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading audit events...</p>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No audit events yet"
              description="Activity and operator events will appear here as the system records them."
              className="min-h-[260px]"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Source</th>
                    <th className="px-4 py-3 font-medium">Event</th>
                    <th className="px-4 py-3 font-medium">Session</th>
                    <th className="px-4 py-3 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((row) => (
                    <tr key={`${row.source}-${row.id}`}>
                      <td className="px-4 py-3">
                        <Badge variant="secondary">{row.source}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{row.label}</div>
                        <div className="text-xs text-muted-foreground">{row.detail}</div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {row.sessionId ?? "none"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatDate(row.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
