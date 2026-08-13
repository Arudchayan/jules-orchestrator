"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Crosshair, ShieldAlert, ShieldCheck, Swords, Workflow } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppStore } from "@/lib/store";
import { computeCommanderRank, loadDrillProgress, summarizeDrillProgress } from "@/modules/adversarial/drill-progress";
import { analyzeWorkflowRisk } from "@/modules/adversarial";
import type { AdversarialReport } from "@/modules/adversarial";

type ScorecardProps = {
  sessions: readonly {
    state?: string;
  }[];
};

export function FleetScorecard({ sessions }: ScorecardProps) {
  const workflows = useAppStore((state) => state.workflows ?? []);
  const [report, setReport] = React.useState<AdversarialReport | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/adversarial/analysis", { cache: "no-store" });
        if (!response.ok) return;
        const nextReport = (await response.json()) as AdversarialReport;
        if (!cancelled) setReport(nextReport);
      } catch {
        // Dashboard remains usable if Threat Lab is unavailable.
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const progress = mounted ? loadDrillProgress() : {};
  const rank = computeCommanderRank(progress);
  const drillSummary = summarizeDrillProgress(progress);

  const workflowRiskCount = React.useMemo(() => {
    let count = 0;
    for (const workflow of workflows) {
      count += analyzeWorkflowRisk({
        id: workflow.id,
        name: workflow.name,
        steps: workflow.steps.map((step) => ({ type: step.type, name: step.name, config: step.config })),
      }).filter((finding) => finding.severity === "critical" || finding.severity === "high").length;
    }
    return count;
  }, [workflows]);

  const attention = sessions.filter((session) =>
    ["AWAITING_PLAN_APPROVAL", "AWAITING_USER_FEEDBACK", "FAILED"].includes(session.state ?? ""),
  ).length;

  const score = isLoading || !report ? null : report.score;
  const scoreColor =
    score === null ? "text-muted-foreground" : score >= 75 ? "text-success" : score >= 50 ? "text-warning" : "text-destructive";

  return (
    <Card className="border-border/70 bg-card-gradient shadow-token-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 md:p-5 md:pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <Swords className="h-4 w-4 text-primary" aria-hidden />
            Fleet scorecard
          </CardTitle>
          <CardDescription className="mt-1 text-xs text-muted-foreground">
            Combined readiness across triage, automation, and adversarial training.
          </CardDescription>
        </div>
        <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">
          {rank.label}
        </Badge>
      </CardHeader>
      <CardContent className="p-4 pt-2 md:p-5 md:pt-2">
        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-24 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-border/70 bg-background/55 p-4">
              <p className="ui-label-caps tracking-wide text-muted-foreground">Security posture</p>
              <p className={`mt-1 tabular-nums text-2xl font-semibold ${scoreColor}`}>
                {score ?? "—"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Live Threat Lab score</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background/55 p-4">
              <p className="ui-label-caps tracking-wide text-muted-foreground">Training score</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold text-foreground">
                {drillSummary.totalPercentage}%
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {drillSummary.completed} drills · {drillSummary.totalEarned}/{drillSummary.totalMax} pts
              </p>
            </div>
            <div className="rounded-2xl border border-warning/25 bg-warning/8 p-4">
              <p className="ui-label-caps tracking-wide text-muted-foreground">Needs attention</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold text-warning">{attention}</p>
              <p className="mt-1 text-xs text-muted-foreground">Sessions waiting on operators</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background/55 p-4">
              <p className="ui-label-caps tracking-wide text-muted-foreground">Workflow risk</p>
              <p className={`mt-1 tabular-nums text-2xl font-semibold ${workflowRiskCount > 0 ? "text-destructive" : "text-success"}`}>
                {workflowRiskCount}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Critical/high workflow findings</p>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button asChild variant="outline" size="sm" className="h-8 rounded-full text-xs">
            <Link href="/adversarial">
              <ShieldAlert className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              Threat Lab
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="h-8 rounded-full text-xs">
            <Link href="/automation/templates">
              <Workflow className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              Templates
            </Link>
          </Button>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <Crosshair className="h-3.5 w-3.5 text-info" aria-hidden />
            {workflowRiskCount > 0
              ? "Review workflow approval gates before the next run."
              : "No critical workflow findings in local automation."}
          </span>
          {score !== null && score >= 75 ? (
            <span className="flex items-center gap-2 text-xs text-success">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              Fleet posture is strong.
            </span>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
