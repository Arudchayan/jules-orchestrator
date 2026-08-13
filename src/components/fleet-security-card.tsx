"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Gauge, ShieldAlert } from "lucide-react";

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
import { computeCommanderRank, loadDrillProgress } from "@/modules/adversarial/drill-progress";
import type { AdversarialReport } from "@/modules/adversarial";

function MiniPostureRing({ score }: { score: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 75 ? "hsl(var(--success))" : score >= 50 ? "hsl(var(--warning))" : "hsl(var(--destructive))";

  return (
    <div className="relative flex size-24 shrink-0 items-center justify-center" aria-label={`Fleet security score ${score} out of 100`}>
      <svg className="size-24 -rotate-90" viewBox="0 0 84 84" aria-hidden>
        <circle cx="42" cy="42" r={radius} fill="none" stroke="hsl(var(--border))" strokeWidth="8" />
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tabular-nums text-2xl font-semibold tracking-tight">{score}</span>
        <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground">Posture</span>
      </div>
    </div>
  );
}

export function FleetSecurityCard() {
  const [report, setReport] = React.useState<AdversarialReport | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/adversarial/analysis", { cache: "no-store" });
        if (!response.ok) return;
        const nextReport = (await response.json()) as AdversarialReport;
        if (!cancelled) setReport(nextReport);
      } catch {
        // The dashboard remains usable if Threat Lab is unavailable.
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const rank = React.useMemo(
    () => computeCommanderRank(typeof window === "undefined" ? {} : loadDrillProgress()),
    [],
  );

  return (
    <Card className="border-border/70 bg-card-gradient shadow-token-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 md:p-5 md:pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <ShieldAlert className="h-4 w-4 text-primary" aria-hidden />
            Fleet security
          </CardTitle>
          <CardDescription className="mt-1 text-xs text-muted-foreground">
            Live adversarial posture and drill rank.
          </CardDescription>
        </div>
        <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">
          {rank.label}
        </Badge>
      </CardHeader>
      <CardContent className="p-4 pt-2 md:p-5 md:pt-2">
        {isLoading ? (
          <div className="flex items-center gap-4">
            <Skeleton className="size-24 shrink-0 rounded-full" />
            <div className="w-full space-y-2">
              <Skeleton className="h-4 w-28 rounded-full" />
              <Skeleton className="h-4 w-40 rounded-full" />
            </div>
          </div>
        ) : report ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <MiniPostureRing score={report.score} />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap gap-2">
                <Badge className="border-destructive/40 bg-destructive/10 text-destructive">
                  {report.summary.critical} critical
                </Badge>
                <Badge className="border-warning/40 bg-warning/10 text-warning">
                  {report.summary.high} high
                </Badge>
                <Badge variant="outline">{report.findings.length} findings</Badge>
              </div>
              <p className="text-xs leading-5 text-muted-foreground">
                {report.score >= 75
                  ? "Strong baseline. Keep scanning prompts and approving state-changing automation."
                  : report.score >= 50
                    ? "Several gaps need attention before this fleet reaches a hardened baseline."
                    : "Critical exposure. Harden secrets and automation gates before running agent fleets."}
              </p>
              <Button asChild variant="outline" size="sm" className="h-8 rounded-full text-xs">
                <Link href="/adversarial">
                  Open Threat Lab
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <Gauge className="h-5 w-5 text-primary" aria-hidden />
            Threat Lab is unavailable right now.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
