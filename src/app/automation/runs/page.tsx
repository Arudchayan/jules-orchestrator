import Link from "next/link";
import { AlertTriangle, Clock3, ExternalLink, GitBranch, ListTree } from "lucide-react";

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
  type WorkflowRunRow,
  workflowRunListAccessWhere,
} from "@/modules/automation";
import { extractRunErrors, extractRunLinks, type RunInspectionLink } from "./run-inspection";
import { RunHistoryActions } from "./run-history-actions";

export const dynamic = "force-dynamic";

type SerializedRun = ReturnType<typeof serializeWorkflowRun>;

type StepExecutionSummary = {
  id: string;
  stepId: string;
  status: string;
  startedAt: Date;
  completedAt: Date | null;
  output: string | null;
  error: string | null;
  attemptNumber: number;
  step: {
    id: string;
    type: string;
    name: string | null;
    order: number;
  };
};

type SessionSummary = {
  id: string;
  julesSessionId: string;
  title: string | null;
  state: string;
  prUrl: string | null;
};

type WorkflowRunWithDetails = WorkflowRunRow & {
  steps: StepExecutionSummary[];
  sessions: SessionSummary[];
};

type SerializedRunWithDetails = SerializedRun & {
  steps: Array<
    Omit<StepExecutionSummary, "startedAt" | "completedAt"> & {
      startedAt: string;
      completedAt: string | null;
    }
  >;
  sessions: SessionSummary[];
  errors: string[];
  links: RunInspectionLink[];
};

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

function serializeRunWithDetails(run: WorkflowRunWithDetails): SerializedRunWithDetails {
  const serializedRun = serializeWorkflowRun(run);
  const steps = run.steps.map((step) => ({
    ...step,
    startedAt: step.startedAt.toISOString(),
    completedAt: step.completedAt?.toISOString() ?? null,
  }));
  const inspectionInput = {
    error: run.error,
    context: serializedRun.context,
    sessions: run.sessions,
    steps: run.steps,
  };

  return {
    ...serializedRun,
    steps,
    sessions: run.sessions,
    errors: extractRunErrors(inspectionInput),
    links: extractRunLinks(inspectionInput),
  };
}

function StepSummaryList({ steps }: { steps: SerializedRunWithDetails["steps"] }) {
  if (steps.length === 0) {
    return <span className="text-xs text-muted-foreground">No step executions yet</span>;
  }

  return (
    <div className="space-y-2">
      {steps.slice(0, 3).map((step) => (
        <div key={step.id} className="flex flex-wrap items-center gap-2">
          <Badge variant={statusVariant(step.status)}>{step.status}</Badge>
          <span className="text-xs text-foreground">
            {step.step.name ?? step.step.type}
          </span>
          <span className="text-xs text-muted-foreground">#{step.step.order + 1}</span>
        </div>
      ))}
      {steps.length > 3 ? (
        <div className="text-xs text-muted-foreground">+{steps.length - 3} more steps</div>
      ) : null}
    </div>
  );
}

function RunSignals({
  errors,
  links,
}: {
  errors: string[];
  links: RunInspectionLink[];
}) {
  return (
    <div className="space-y-2">
      {errors[0] ? (
        <div className="flex max-w-sm gap-2 text-xs text-destructive">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none" />
          <span className="line-clamp-2">{errors[0]}</span>
        </div>
      ) : (
        <div className="text-xs text-muted-foreground">No errors recorded</div>
      )}
      {links.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {links.slice(0, 2).map((link) => (
            <Button key={link.href} asChild variant="outline" size="sm" className="h-7 rounded-lg px-2 text-xs">
              <Link href={link.href} target={link.href.startsWith("http") ? "_blank" : undefined}>
                <ExternalLink className="mr-1.5 h-3 w-3" />
                {link.source}
              </Link>
            </Button>
          ))}
          {links.length > 2 ? (
            <span className="self-center text-xs text-muted-foreground">+{links.length - 2} links</span>
          ) : null}
        </div>
      ) : (
        <div className="text-xs text-muted-foreground">No Jules links captured</div>
      )}
    </div>
  );
}

async function getRecentRuns(): Promise<{ runs: SerializedRunWithDetails[]; loadError: boolean }> {
  try {
    const session = await auth();
    if (!session?.user?.email) return { runs: [], loadError: false };

    const user = await resolveAutomationUserWithTeams(session.user.email);
    if (!user) return { runs: [], loadError: false };

    const runs = await prisma.workflowRun.findMany({
      where: workflowRunListAccessWhere(user),
      include: {
        workflow: { select: { id: true, name: true } },
        steps: {
          include: {
            step: { select: { id: true, type: true, name: true, order: true } },
          },
          orderBy: { startedAt: "asc" },
        },
        sessions: {
          select: {
            id: true,
            julesSessionId: true,
            title: true,
            state: true,
            prUrl: true,
          },
        },
      },
      orderBy: { startedAt: "desc" },
      take: 50,
    });

    return { runs: (runs as WorkflowRunWithDetails[]).map(serializeRunWithDetails), loadError: false };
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
        description="Recent durable automation runs with step execution details, Jules session links, and captured errors."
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
                    <th className="px-5 py-4 font-medium">Steps</th>
                    <th className="px-5 py-4 font-medium">Signals</th>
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
                      <td className="px-5 py-4">
                        <StepSummaryList steps={run.steps} />
                      </td>
                      <td className="px-5 py-4">
                        <RunSignals errors={run.errors} links={run.links} />
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        {formatDate(run.startedAt)}
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        {run.completedAt ? formatDate(run.completedAt) : "Not completed"}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-2">
                          <Button asChild variant="outline" size="sm" className="rounded-xl">
                            <Link href={`/automation/runs/${run.id}`}>
                              <ListTree className="mr-2 h-3.5 w-3.5" />
                              Details
                            </Link>
                          </Button>
                          <RunHistoryActions
                            workflowId={run.workflowId}
                            runId={run.id}
                            status={run.status}
                          />
                        </div>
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
