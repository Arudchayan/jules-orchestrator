import Link from "next/link";
import { AlertTriangle, ArrowLeft, ExternalLink, ListTree } from "lucide-react";

import { auth } from "@/auth";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import {
  resolveAutomationUserWithTeams,
  serializeWorkflowRun,
  type WorkflowRunRow,
  workflowRunListAccessWhere,
} from "@/modules/automation";
import { extractRunErrors, extractRunLinks, type RunInspectionLink } from "../run-inspection";
import { RunHistoryActions } from "../run-history-actions";

export const dynamic = "force-dynamic";

type StepExecutionDetail = {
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

type SessionDetail = {
  id: string;
  julesSessionId: string;
  title: string | null;
  state: string;
  prUrl: string | null;
};

type WorkflowRunDetail = WorkflowRunRow & {
  steps: StepExecutionDetail[];
  sessions: SessionDetail[];
};

type SerializedRunDetail = ReturnType<typeof serializeWorkflowRun> & {
  steps: Array<
    Omit<StepExecutionDetail, "startedAt" | "completedAt"> & {
      startedAt: string;
      completedAt: string | null;
    }
  >;
  sessions: SessionDetail[];
  errors: string[];
  links: RunInspectionLink[];
};

interface PageProps {
  params: Promise<{ id: string }>;
}

function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "completed" || status === "success") return "default";
  if (status === "failed") return "destructive";
  if (status === "cancelled" || status === "skipped") return "outline";
  return "secondary";
}

function formatDate(value: string | null): string {
  if (!value) return "Not completed";
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatJson(raw: string | null): string | null {
  if (!raw) return null;

  try {
    return JSON.stringify(JSON.parse(raw) as unknown, null, 2);
  } catch {
    return raw;
  }
}

function serializeRunDetail(run: WorkflowRunDetail): SerializedRunDetail {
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

async function getRunDetail(id: string): Promise<{
  run: SerializedRunDetail | null;
  loadError: boolean;
}> {
  try {
    const session = await auth();
    if (!session?.user?.email) return { run: null, loadError: false };

    const user = await resolveAutomationUserWithTeams(session.user.email);
    if (!user) return { run: null, loadError: false };

    const run = await prisma.workflowRun.findFirst({
      where: {
        id,
        ...workflowRunListAccessWhere(user),
      },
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
    });

    return {
      run: run ? serializeRunDetail(run as WorkflowRunDetail) : null,
      loadError: false,
    };
  } catch (error) {
    logger.error({ err: error, runId: id }, "Failed to load automation run detail");
    return { run: null, loadError: true };
  }
}

function LinkList({ links }: { links: RunInspectionLink[] }) {
  if (links.length === 0) {
    return <p className="text-sm text-muted-foreground">No Jules or PR links were captured in context or step output.</p>;
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {links.map((link) => (
        <Button key={link.href} asChild variant="outline" className="h-auto justify-start rounded-xl p-3">
          <Link
            href={link.href}
            target={link.href.startsWith("http") ? "_blank" : undefined}
            rel={link.href.startsWith("http") ? "noopener noreferrer" : undefined}
          >
            <ExternalLink className="mr-2 h-4 w-4" />
            <span className="flex flex-col items-start gap-1 text-left">
              <span>{link.label}</span>
              <span className="text-xs text-muted-foreground">{link.source}</span>
            </span>
          </Link>
        </Button>
      ))}
    </div>
  );
}

function ErrorList({ errors }: { errors: string[] }) {
  if (errors.length === 0) {
    return <p className="text-sm text-muted-foreground">No workflow or step errors recorded.</p>;
  }

  return (
    <div className="space-y-3">
      {errors.map((error, index) => (
        <div key={`${error}-${index}`} className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertTriangle className="mr-2 inline h-4 w-4" />
          {error}
        </div>
      ))}
    </div>
  );
}

function StepExecutionCard({ step }: { step: SerializedRunDetail["steps"][number] }) {
  const output = formatJson(step.output);

  return (
    <div className="rounded-xl border border-border/70 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant(step.status)}>{step.status}</Badge>
            <span className="font-medium">{step.step.name ?? step.step.type}</span>
            <span className="text-xs text-muted-foreground">#{step.step.order + 1}</span>
          </div>
          <div className="mt-1 font-mono text-xs text-muted-foreground">{step.stepId}</div>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <div>Started {formatDate(step.startedAt)}</div>
          <div>Completed {formatDate(step.completedAt)}</div>
          <div>Attempt {step.attemptNumber}</div>
        </div>
      </div>

      {step.error ? (
        <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {step.error}
        </div>
      ) : null}

      {output ? (
        <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-muted p-3 text-xs text-muted-foreground">
          {output}
        </pre>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">No output captured for this step.</p>
      )}
    </div>
  );
}

export default async function AutomationRunDetailPage({ params }: PageProps) {
  const { id } = await params;
  const { run, loadError } = await getRunDetail(id);

  if (!run) {
    return (
      <div className="p-0">
        <EmptyState
          icon={ListTree}
          title={loadError ? "Run detail is unavailable" : "Workflow run not found"}
          description={
            loadError
              ? "The database connection could not be reached. Try again once the durable store is available."
              : "This run either does not exist or is outside your automation scope."
          }
          action={
            <Button asChild className="rounded-xl">
              <Link href="/automation/runs">Back to runs</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title={run.workflow?.name ?? "Workflow run"}
        eyebrow="Automation run detail"
        description={run.id}
      >
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm" className="rounded-xl">
            <Link href="/automation/runs">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to runs
            </Link>
          </Button>
          <RunHistoryActions workflowId={run.workflowId} runId={run.id} status={run.status} />
        </div>
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="rounded-[1.5rem]">
          <CardHeader>
            <CardTitle className="text-base">Status</CardTitle>
            <CardDescription>Current durable run state</CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant={statusVariant(run.status)}>{run.status}</Badge>
          </CardContent>
        </Card>
        <Card className="rounded-[1.5rem]">
          <CardHeader>
            <CardTitle className="text-base">Started</CardTitle>
            <CardDescription>{run.triggeredBy ?? "unknown"} trigger</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">{formatDate(run.startedAt)}</CardContent>
        </Card>
        <Card className="rounded-[1.5rem]">
          <CardHeader>
            <CardTitle className="text-base">Completed</CardTitle>
            <CardDescription>{run.steps.length} step execution{run.steps.length === 1 ? "" : "s"}</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">{formatDate(run.completedAt)}</CardContent>
        </Card>
      </div>

      <Card className="rounded-[1.5rem]">
        <CardHeader>
          <CardTitle className="text-lg">Jules links</CardTitle>
          <CardDescription>Links discovered from session rows, run context, and step output.</CardDescription>
        </CardHeader>
        <CardContent>
          <LinkList links={run.links} />
        </CardContent>
      </Card>

      <Card className="rounded-[1.5rem]">
        <CardHeader>
          <CardTitle className="text-lg">Errors</CardTitle>
          <CardDescription>Workflow-level, context, and step execution failures.</CardDescription>
        </CardHeader>
        <CardContent>
          <ErrorList errors={run.errors} />
        </CardContent>
      </Card>

      <Card className="rounded-[1.5rem]">
        <CardHeader>
          <CardTitle className="text-lg">Step executions</CardTitle>
          <CardDescription>Durable step execution rows for this workflow run.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {run.steps.length > 0 ? (
            run.steps.map((step) => <StepExecutionCard key={step.id} step={step} />)
          ) : (
            <p className="text-sm text-muted-foreground">
              No step executions have been created for this run yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
