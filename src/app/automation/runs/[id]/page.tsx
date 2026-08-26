import Link from "next/link";
import { AlertTriangle, ArrowLeft, ExternalLink, ListTree, ShieldAlert, ShieldCheck } from "lucide-react";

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
  if (status === "paused" || status === "waiting_approval") return "outline";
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
    <div className="rounded-2xl border border-border/70 bg-card-gradient p-4 shadow-token-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant(step.status)} className="h-6 rounded-full capitalize">
              <span className="status-dot mr-1.5 h-1.5 w-1.5" aria-hidden />
              {step.status}
            </Badge>
            <span className="truncate font-medium text-foreground">{step.step.name ?? step.step.type}</span>
            <Badge variant="outline" className="rounded-full px-2 py-0 text-[10px]">
              #{step.step.order + 1}
            </Badge>
            <Badge variant="outline" className="rounded-full px-2 py-0 text-[10px] uppercase tracking-wider">
              {step.step.type}
            </Badge>
          </div>
          <div className="mt-1 font-mono text-xs text-muted-foreground">{step.stepId}</div>
        </div>
        <div className="grid shrink-0 gap-1.5 rounded-xl border border-border/70 bg-background/55 px-3 py-2 text-right text-xs text-muted-foreground">
          <div className="flex items-center justify-end gap-2">
            <span className="ui-label-caps text-[9px]">Started</span>
            <span className="tabular-nums font-medium text-foreground">{formatDate(step.startedAt)}</span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <span className="ui-label-caps text-[9px]">Completed</span>
            <span className="tabular-nums font-medium text-foreground">{formatDate(step.completedAt)}</span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <span className="ui-label-caps text-[9px]">Attempt</span>
            <span className="tabular-nums font-medium text-foreground">{step.attemptNumber}</span>
          </div>
        </div>
      </div>

      {step.error ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/8 p-3 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{step.error}</span>
        </div>
      ) : null}

      {output ? (
        <pre className="mt-3 max-h-64 overflow-auto rounded-xl border border-border/70 bg-background/70 p-3 font-mono text-xs text-muted-foreground">
          {output}
        </pre>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          No output captured for this step.
        </p>
      )}
    </div>
  );
}

function RunRiskPanel({ steps, errors }: { steps: SerializedRunDetail["steps"]; errors: string[] }) {
  const highImpactSteps = steps.filter((step) =>
    ["shell", "run_shell", "bash", "http_request", "http", "publish", "delete", "github_push", "git_push"].includes(step.step.type),
  );
  const hasApproval = steps.some((step) =>
    /approval|approve|human/i.test(step.step.type) || /approval|human/i.test(step.step.name ?? ""),
  );

  return (
    <Card className="border-border/70 bg-card-gradient shadow-token-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <ShieldAlert className="h-5 w-5 text-primary" />
          </div>
          Run risk profile
        </CardTitle>
        <CardDescription>
          Adversarial review of the steps that executed in this run.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border/70 bg-background/55 p-3">
            <p className="ui-label-caps text-muted-foreground">High-impact steps</p>
            <p className="mt-1 text-lg font-semibold text-foreground">{highImpactSteps.length}</p>
          </div>
          <div className="rounded-xl border border-border/70 bg-background/55 p-3">
            <p className="ui-label-caps text-muted-foreground">Approval gate</p>
            <p className="mt-1 text-lg font-semibold text-success">{hasApproval ? "Present" : "Missing"}</p>
          </div>
          <div className="rounded-xl border border-border/70 bg-background/55 p-3">
            <p className="ui-label-caps text-muted-foreground">Errors recorded</p>
            <p className="mt-1 text-lg font-semibold text-destructive">{errors.length}</p>
          </div>
        </div>
        {!hasApproval && highImpactSteps.length > 0 ? (
          <div className="flex items-start gap-2 rounded-xl border border-warning/35 bg-warning/8 p-3 text-sm text-foreground">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            <p className="text-xs leading-5 text-muted-foreground">
              <span className="font-medium text-foreground">Approval gap detected.</span>{" "}
              This run reached high-impact steps without a human approval gate. Add one before running similar workflows.
            </p>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-xl border border-success/25 bg-success/8 p-3 text-sm">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
            <p className="text-xs leading-5 text-muted-foreground">
              <span className="font-medium text-foreground">No approval gap.</span>{" "}
              High-impact work was gated by approval or no high-impact steps executed.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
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
          <RunHistoryActions
            workflowId={run.workflowId}
            runId={run.id}
            status={run.status}
            approvalMessage={
              typeof run.context.pendingApproval === "object" &&
              run.context.pendingApproval &&
              !Array.isArray(run.context.pendingApproval) &&
              typeof (run.context.pendingApproval as { message?: unknown }).message === "string"
                ? (run.context.pendingApproval as { message: string }).message
                : null
            }
          />
        </div>
      </PageHeader>

      <RunRiskPanel steps={run.steps} errors={run.errors} />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="rounded-[1.5rem] border-border/70 bg-card-gradient shadow-token-sm">
          <CardHeader>
            <CardTitle className="text-base">Status</CardTitle>
            <CardDescription>Current durable run state</CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant={statusVariant(run.status)}>{run.status}</Badge>
          </CardContent>
        </Card>
        <Card className="rounded-[1.5rem] border-border/70 bg-card-gradient shadow-token-sm">
          <CardHeader>
            <CardTitle className="text-base">Started</CardTitle>
            <CardDescription>{run.triggeredBy ?? "unknown"} trigger</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">{formatDate(run.startedAt)}</CardContent>
        </Card>
        <Card className="rounded-[1.5rem] border-border/70 bg-card-gradient shadow-token-sm">
          <CardHeader>
            <CardTitle className="text-base">Completed</CardTitle>
            <CardDescription>{run.steps.length} step execution{run.steps.length === 1 ? "" : "s"}</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">{formatDate(run.completedAt)}</CardContent>
        </Card>
      </div>

      <Card className="rounded-[1.5rem] border-border/70 bg-card-gradient shadow-token-sm">
        <CardHeader>
          <CardTitle className="text-lg">Jules links</CardTitle>
          <CardDescription>Links discovered from session rows, run context, and step output.</CardDescription>
        </CardHeader>
        <CardContent>
          <LinkList links={run.links} />
        </CardContent>
      </Card>

      <Card className="rounded-[1.5rem] border-border/70 bg-card-gradient shadow-token-sm">
        <CardHeader>
          <CardTitle className="text-lg">Errors</CardTitle>
          <CardDescription>Workflow-level, context, and step execution failures.</CardDescription>
        </CardHeader>
        <CardContent>
          <ErrorList errors={run.errors} />
        </CardContent>
      </Card>

      <Card className="rounded-[1.5rem] border-border/70 bg-card-gradient shadow-token-sm">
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
