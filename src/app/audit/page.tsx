"use client";

import { useEffect, useMemo, useState } from "react";
import { ClipboardList, ListChecks, Radio, RefreshCw, UserCog, Workflow } from "lucide-react";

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
  workflowRuns: {
    id: string;
    status: string;
    workflowId: string;
    triggeredBy: string | null;
    startedAt: string;
    completedAt: string | null;
    error: string | null;
    workflow: { name: string } | null;
  }[];
  integrationEvents: {
    id: string;
    eventType: string;
    status: string;
    sessionId: string | null;
    workflowRunId: string | null;
    createdAt: string;
    integration: { id: string; name: string; type: string };
  }[];
  webhookInvocations: {
    id: string;
    source: string | null;
    status: string;
    response: string | null;
    createdAt: string;
    webhook: { id: string; name: string };
  }[];
}

type AuditRow = {
  id: string;
  source: "ActivityLog" | "OperatorEvent" | "WorkflowRun" | "IntegrationEvent" | "WebhookInvocation";
  label: string;
  detail: string;
  sessionId: string | null;
  createdAt: string;
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatDate(value: string): string {
  return dateFormatter.format(new Date(value));
}

const SOURCE_STYLES: Record<AuditRow["source"], string> = {
  ActivityLog: "border-info/30 bg-info/10 text-info",
  OperatorEvent: "border-primary/30 bg-primary/10 text-primary",
  WorkflowRun: "border-warning/30 bg-warning/10 text-warning",
  IntegrationEvent: "border-success/30 bg-success/10 text-success",
  WebhookInvocation: "border-chart-4/30 bg-chart-4/10 text-chart-4",
};

const SOURCE_ICONS = {
  ActivityLog: ListChecks,
  OperatorEvent: UserCog,
  WorkflowRun: Workflow,
  IntegrationEvent: RefreshCw,
  WebhookInvocation: Radio,
} as const;

export default function AuditPage() {
  const [data, setData] = useState<AuditResponse>({
    activityLogs: [],
    operatorEvents: [],
    workflowRuns: [],
    integrationEvents: [],
    webhookInvocations: [],
  });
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
    const workflowRows = data.workflowRuns.map((run) => ({
      id: run.id,
      source: "WorkflowRun" as const,
      label: `${run.workflow?.name ?? "Workflow"}:${run.status}`,
      detail: `trigger ${run.triggeredBy ?? "unknown"}${run.error ? `; ${run.error}` : ""}`,
      sessionId: null,
      createdAt: run.startedAt,
    }));
    const integrationRows = data.integrationEvents.map((event) => ({
      id: event.id,
      source: "IntegrationEvent" as const,
      label: `${event.integration.type}:${event.eventType}`,
      detail: `${event.integration.name} ${event.status}`,
      sessionId: event.sessionId,
      createdAt: event.createdAt,
    }));
    const webhookRows = data.webhookInvocations.map((invocation) => ({
      id: invocation.id,
      source: "WebhookInvocation" as const,
      label: `${invocation.webhook.name}:${invocation.status}`,
      detail: invocation.response ?? invocation.source ?? invocation.webhook.id,
      sessionId: null,
      createdAt: invocation.createdAt,
    }));

    return [...activityRows, ...operatorRows, ...workflowRows, ...integrationRows, ...webhookRows].sort(
      (a, b) => (b.createdAt > a.createdAt ? 1 : b.createdAt < a.createdAt ? -1 : 0),
    );
  }, [
    data.activityLogs,
    data.integrationEvents,
    data.operatorEvents,
    data.webhookInvocations,
    data.workflowRuns,
  ]);

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Audit"
        eyebrow="Operations"
        description="Recent automation, webhook, integration, and operator audit records."
      />

      {error ? (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-5">
        {(
          [
            ["ActivityLog", data.activityLogs.length, ListChecks],
            ["OperatorEvent", data.operatorEvents.length, UserCog],
            ["WorkflowRun", data.workflowRuns.length, Workflow],
            ["IntegrationEvent", data.integrationEvents.length, RefreshCw],
            ["WebhookInvocation", data.webhookInvocations.length, Radio],
          ] as const
        ).map(([source, count, Icon]) => (
          <div
            key={source}
            className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card-gradient p-3 shadow-token-sm"
          >
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${SOURCE_STYLES[source]}`}>
              <Icon className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="tabular-nums text-lg font-semibold leading-tight text-foreground">{count}</p>
              <p className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
                {source.replace(/([a-z])([A-Z])/g, "$1 $2")}
              </p>
            </div>
          </div>
        ))}
      </div>

      <Card className="border-border/70 bg-card-gradient shadow-token-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <ClipboardList className="h-5 w-5 text-primary" />
            </div>
            Recent audit events
          </CardTitle>
          <CardDescription>Automation, webhook, integration, and operator audit trail.</CardDescription>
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
            <div className="overflow-x-auto rounded-2xl border border-border/70">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border/70 bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Source</th>
                    <th className="px-4 py-3 font-medium">Event</th>
                    <th className="px-4 py-3 font-medium">Session</th>
                    <th className="px-4 py-3 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {rows.map((row) => (
                    <tr key={`${row.source}-${row.id}`} className="transition-colors hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={`gap-1.5 ${SOURCE_STYLES[row.source]}`}>
                          {(() => {
                            const Icon = SOURCE_ICONS[row.source];
                            return <Icon className="h-3 w-3" aria-hidden />;
                          })()}
                          {row.source}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{row.label}</div>
                        <div className="mt-0.5 line-clamp-2 text-xs leading-5 text-muted-foreground">{row.detail}</div>
                      </td>
                      <td className="px-4 py-3">
                        {row.sessionId ? (
                          <code className="rounded-lg bg-muted/40 px-2 py-1 font-mono text-xs text-muted-foreground">
                            {row.sessionId.slice(0, 12)}
                          </code>
                        ) : (
                          <span className="text-xs text-muted-foreground">none</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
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
