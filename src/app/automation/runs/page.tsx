import Link from "next/link";
import { Clock3, GitBranch } from "lucide-react";

import { auth } from "@/auth";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import {
  resolveAutomationUserWithTeams,
  serializeWorkflowRun,
  workflowRunListAccessWhere,
} from "@/modules/automation";
import { RunHistoryActions } from "./run-history-actions";

export const dynamic = "force-dynamic";

type SerializedRun = ReturnType<typeof serializeWorkflowRun>;

function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "completed") return "default";
  if (status === "failed") return "destructive";
  if (status === "cancelled") return "outline";
  return "secondary";
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

async function getRecentRuns(): Promise<{ runs: SerializedRun[]; loadError: boolean }> {
  try {
    const session = await auth();
    if (!session?.user?.email) return { runs: [], loadError: false };

    const user = await resolveAutomationUserWithTeams(session.user.email);
    if (!user) return { runs: [], loadError: false };

    const runs = await prisma.workflowRun.findMany({
      where: workflowRunListAccessWhere(user),
      include: { workflow: { select: { id: true, name: true } } },
      orderBy: { startedAt: "desc" },
      take: 50,
    });

    return { runs: runs.map(serializeWorkflowRun), loadError: false };
  } catch (error) {
    logger.error({ err: error }, "Failed to load automation run history");
    return { runs: [], loadError: true };
  }
}

export default async function AutomationRunsPage() {
  const { runs, loadError } = await getRecentRuns();

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Workflow runs"
        eyebrow="Automation"
        description="Recent durable automation run records created through the Prisma workflow engine foundation."
      >
        <Button asChild variant="outline" size="sm" className="rounded-xl">
          <Link href="/workflows">
            <GitBranch className="mr-2 h-4 w-4" />
            Back to workflows
          </Link>
        </Button>
      </PageHeader>

      {runs.length > 0 ? (
        <Card className="rounded-[1.5rem]">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border/70 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-5 py-4 font-medium">Workflow</th>
                    <th className="px-5 py-4 font-medium">Status</th>
                    <th className="px-5 py-4 font-medium">Triggered by</th>
                    <th className="px-5 py-4 font-medium">Started</th>
                    <th className="px-5 py-4 font-medium">Completed</th>
                    <th className="px-5 py-4 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {runs.map((run) => (
                    <tr key={run.id} className="align-top">
                      <td className="px-5 py-4">
                        <div className="font-medium text-foreground">
                          {run.workflow?.name ?? "Unknown workflow"}
                        </div>
                        <div className="mt-1 font-mono text-xs text-muted-foreground">{run.id}</div>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant={statusVariant(run.status)}>{run.status}</Badge>
                        {run.error && (
                          <div className="mt-2 max-w-xs text-xs text-muted-foreground">
                            {run.error}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        {run.triggeredBy ?? "unknown"}
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        {formatDate(run.startedAt)}
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        {run.completedAt ? formatDate(run.completedAt) : "Not completed"}
                      </td>
                      <td className="px-5 py-4">
                        <RunHistoryActions
                          workflowId={run.workflowId}
                          runId={run.id}
                          status={run.status}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={Clock3}
          title={loadError ? "Run history is unavailable" : "No workflow runs yet"}
          description={
            loadError
              ? "The database connection could not be reached. Run history will appear here once the durable store is available."
              : "Start a workflow through the automation API to create a durable run record."
          }
          action={
            <Button asChild className="rounded-xl">
              <Link href="/workflows">Open workflows</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
