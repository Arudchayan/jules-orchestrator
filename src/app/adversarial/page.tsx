"use client";

import * as React from "react";
import { Suspense } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Database,
  Download,
  Gauge,
  Radar,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Swords,
} from "lucide-react";
import { useSearchParams } from "next/navigation";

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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useJulesApiKeyConfigured } from "@/hooks/use-jules-api-key";
import { getJulesClient, getSessionId } from "@/modules/jules-bridge";
import { useJulesSessionsCatalog } from "@/hooks/use-jules-sessions-catalog";
import { getRepoLabelForSession } from "@/app/sessions/components/sessions-get-repo-label";
import { ThreatDrills } from "./threat-drills";
import { WorkflowRiskRegister } from "./workflow-risk-register";
import {
  analyzePromptRisk,
  buildReport,
  type AdversarialFinding,
  type AdversarialReport,
  type AdversarialSeverity,
} from "@/modules/adversarial";

type RepoRiskRow = {
  repo: string;
  sessions: number;
  findings: AdversarialFinding[];
  critical: number;
  high: number;
  medium: number;
  topFinding: string | null;
};

const SEVERITY_STYLES: Record<AdversarialSeverity, string> = {
  critical: "border-destructive/40 bg-destructive/10 text-destructive",
  high: "border-orange-400/40 bg-orange-400/10 text-orange-300",
  medium: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  low: "border-info/40 bg-info/10 text-info",
  info: "border-border/70 bg-muted/40 text-muted-foreground",
  pass: "border-success/40 bg-success/10 text-success",
};

const SEVERITY_LABELS: Record<AdversarialSeverity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  info: "Info",
  pass: "Pass",
};

function PostureRing({ score }: { score: number }) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 75 ? "hsl(var(--success))" : score >= 50 ? "hsl(var(--warning))" : "hsl(var(--destructive))";

  return (
    <div className="relative flex size-40 items-center justify-center" aria-label={`Posture score ${score} out of 100`}>
      <svg className="size-40 -rotate-90" viewBox="0 0 140 140" aria-hidden>
        <circle cx="70" cy="70" r={radius} fill="none" stroke="hsl(var(--border))" strokeWidth="10" />
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tabular-nums text-4xl font-semibold tracking-tight">{score}</span>
        <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Posture</span>
      </div>
    </div>
  );
}

function SeverityChip({
  severity,
  count,
}: {
  severity: Exclude<AdversarialSeverity, "pass">;
  count: number;
}) {
  return (
    <div className={`flex items-center justify-between gap-4 rounded-xl border px-3.5 py-3 ${SEVERITY_STYLES[severity]}`}>
      <span className="flex items-center gap-2 text-sm font-medium">
        {severity === "critical" || severity === "high" ? (
          <AlertTriangle className="h-4 w-4" aria-hidden />
        ) : severity === "medium" || severity === "low" ? (
          <Crosshair className="h-4 w-4" aria-hidden />
        ) : (
          <Radar className="h-4 w-4" aria-hidden />
        )}
        {SEVERITY_LABELS[severity]}
      </span>
      <span className="tabular-nums text-lg font-semibold">{count}</span>
    </div>
  );
}

function FindingRow({ finding }: { finding: AdversarialFinding }) {
  return (
    <div className="flex gap-3 px-4 py-4">
      <Badge className={`h-fit shrink-0 border ${SEVERITY_STYLES[finding.severity]}`}>
        {SEVERITY_LABELS[finding.severity]}
      </Badge>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-sm font-semibold text-foreground">{finding.title}</h3>
          <Badge variant="outline" className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            {finding.category}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{finding.detail}</p>
        {finding.evidence ? (
          <code className="mt-2 block max-w-full truncate rounded-lg bg-background/80 px-2.5 py-1.5 font-mono text-xs text-foreground/80">
            {finding.evidence}
          </code>
        ) : null}
        <p className="mt-2 flex gap-2 text-xs leading-5 text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden />
          <span>{finding.remediation}</span>
        </p>
      </div>
    </div>
  );
}

function AdversarialPageInner() {
  const hasKey = useJulesApiKeyConfigured();
  const client = getJulesClient();
  const catalogQuery = useJulesSessionsCatalog(client);
  const [report, setReport] = React.useState<AdversarialReport | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [promptDraft, setPromptDraft] = React.useState("");
  const [promptFindings, setPromptFindings] = React.useState<AdversarialFinding[]>([]);
  const searchParams = useSearchParams();
  const sessionParam = searchParams.get("session") ?? "";
  const [sessionScan, setSessionScan] = React.useState<{
    id: string;
    title: string;
    findings: AdversarialFinding[];
    loading: boolean;
    error: string;
  }>({
    id: sessionParam ?? "",
    title: "",
    findings: [],
    loading: Boolean(sessionParam),
    error: "",
  });

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      setLoadError("");
      try {
        const response = await fetch("/api/adversarial/analysis", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load adversarial posture.");
        const nextReport = (await response.json()) as AdversarialReport;
        if (!cancelled) setReport(nextReport);
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Unable to load adversarial posture.");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const sessionFindings = React.useMemo(() => {
    if (!report) return [];
    const sessions = catalogQuery.data?.sessions ?? [];
    const seen = new Set<string>();
    const findings: AdversarialFinding[] = [];
    for (const session of sessions) {
      const scanText = `${session.title ?? ""}\n${session.prompt ?? ""}`;
      if (!scanText.trim()) continue;
      for (const finding of analyzePromptRisk(scanText)) {
        if (seen.has(finding.title)) continue;
        seen.add(finding.title);
        findings.push({
          ...finding,
          category: "session",
          evidence: `${getSessionId(session).slice(0, 8)} · ${(session.title ?? "Untitled session").slice(0, 60)}`,
        });
      }
      if (findings.length >= 8) break;
    }
    return findings;
  }, [catalogQuery.data?.sessions, report]);

  const mergedReport = React.useMemo(() => {
    if (!report) return null;
    const findings = [...report.findings, ...sessionFindings];
    return buildReport({
      findings,
      coverage: report.coverage,
      scenarios: report.scenarios,
    });
  }, [report, sessionFindings]);

  const runPromptScan = () => {
    setPromptFindings(analyzePromptRisk(promptDraft));
  };

  const scanState = promptFindings.length === 0 ? "clear" : "findings";

  React.useEffect(() => {
    if (!sessionParam || !hasKey) return;
    let cancelled = false;
    async function scanSession() {
      setSessionScan({
        id: sessionParam,
        title: "",
        findings: [],
        loading: true,
        error: "",
      });
      try {
        const julesClient = getJulesClient();
        if (!julesClient) throw new Error("Jules client is unavailable.");
        const session = await julesClient.getSession(`sessions/${sessionParam}`);
        if (cancelled) return;
        const scanText = `${session.title ?? ""}\n${session.prompt ?? ""}`;
        setSessionScan({
          id: sessionParam,
          title: session.title ?? getSessionId(session),
          findings: analyzePromptRisk(scanText),
          loading: false,
          error: "",
        });
      } catch (error) {
        if (!cancelled) {
          setSessionScan({
            id: sessionParam,
            title: "",
            findings: [],
            loading: false,
            error: error instanceof Error ? error.message : "Unable to scan this session.",
          });
        }
      }
    }
    void scanSession();
    return () => {
      cancelled = true;
    };
  }, [sessionParam, hasKey]);

  const repoRisk = React.useMemo<RepoRiskRow[]>(() => {
    const sessions = catalogQuery.data?.sessions ?? [];
    const byRepo = new Map<string, RepoRiskRow>();
    for (const session of sessions) {
      const repo = getRepoLabelForSession(session);
      const row = byRepo.get(repo) ?? {
        repo,
        sessions: 0,
        findings: [],
        critical: 0,
        high: 0,
        medium: 0,
        topFinding: null,
      };
      row.sessions += 1;
      const scanText = `${session.title ?? ""}\n${session.prompt ?? ""}`;
      const findings = analyzePromptRisk(scanText).filter(
        (finding) => !row.findings.some((existing) => existing.title === finding.title),
      );
      row.findings.push(...findings);
      for (const finding of findings) {
        if (finding.severity === "critical") row.critical += 1;
        else if (finding.severity === "high") row.high += 1;
        else if (finding.severity === "medium") row.medium += 1;
      }
      row.topFinding ??= findings[0]?.title ?? null;
      byRepo.set(repo, row);
    }
    return [...byRepo.values()]
      .sort((a, b) => (b.critical * 3 + b.high * 2 + b.medium) - (a.critical * 3 + a.high * 2 + a.medium))
      .slice(0, 10);
  }, [catalogQuery.data?.sessions]);

  const exportReport = () => {
    if (!mergedReport) return;
    const blob = new Blob([JSON.stringify(mergedReport, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `adversarial-report-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Adversarial Analysis"
        eyebrow="Threat Lab"
        description="Red-team posture for the fleet: environment hardening, prompt-injection risk, secret exposure, and automation approval gaps."
      >
        <Button variant="outline" size="sm" onClick={exportReport} disabled={!mergedReport}>
          <Download className="mr-2 h-4 w-4" aria-hidden />
          Export report
        </Button>
      </PageHeader>

      {loadError ? (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
          {loadError}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 rounded-[1.5rem]" />
          <Skeleton className="h-64 rounded-[1.5rem] lg:col-span-2" />
        </div>
      ) : mergedReport ? (
        <>
          <section className="grid gap-4 lg:grid-cols-3">
            <Card className="border-border/70 bg-card-gradient shadow-token-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <Gauge className="h-4 w-4 text-primary" aria-hidden />
                  Fleet posture
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center gap-4 pb-6">
                <PostureRing score={mergedReport.score} />
                <p className="max-w-xs text-center text-xs leading-5 text-muted-foreground">
                  {mergedReport.score >= 75
                    ? "Strong baseline. Keep scanning prompts and approving state-changing automation."
                    : mergedReport.score >= 50
                      ? "Several gaps need attention before this fleet reaches a hardened baseline."
                      : "Critical exposure. Harden environment secrets and automation gates before running agent fleets."}
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/70 bg-card/85 shadow-token-sm lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Severity breakdown
                </CardTitle>
                <CardDescription>
                  {mergedReport.findings.length} total findings across environment, prompts, sessions, and workflows.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <SeverityChip severity="critical" count={mergedReport.summary.critical} />
                <SeverityChip severity="high" count={mergedReport.summary.high} />
                <SeverityChip severity="medium" count={mergedReport.summary.medium} />
                <SeverityChip severity="low" count={mergedReport.summary.low} />
                <SeverityChip severity="info" count={mergedReport.summary.info} />
                <div className="flex items-center justify-between gap-4 rounded-xl border border-success/40 bg-success/10 px-3.5 py-3 text-success">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <CheckCircle2 className="h-4 w-4" aria-hidden />
                    {SEVERITY_LABELS.pass}
                  </span>
                  <span className="tabular-nums text-lg font-semibold">{mergedReport.summary.pass}</span>
                </div>
              </CardContent>
            </Card>
          </section>

          {sessionParam ? (
            <Card className="border-border/70 bg-card-gradient shadow-token-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <ShieldAlert className="h-4 w-4 text-warning" aria-hidden />
                  Session red-team
                </CardTitle>
                <CardDescription>
                  Live scan of the session you opened from the session detail header.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {sessionScan.loading ? (
                  <div className="space-y-3" aria-busy="true">
                    <Skeleton className="h-5 w-64 rounded-full" />
                    <Skeleton className="h-24 w-full rounded-xl" />
                  </div>
                ) : sessionScan.error ? (
                  <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    {sessionScan.error}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded-lg border border-border/70 bg-muted/45 px-2.5 py-1 font-mono text-xs text-muted-foreground">
                        {sessionScan.id.slice(0, 14)}
                      </code>
                      <span className="text-sm font-medium text-foreground">{sessionScan.title || "Untitled session"}</span>
                      {sessionScan.findings.length === 0 ? (
                        <Badge className="border border-success/40 bg-success/10 text-success">
                          <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden />
                          Clean
                        </Badge>
                      ) : (
                        <Badge className="border border-warning/40 bg-warning/10 text-warning">
                          {sessionScan.findings.length} finding{sessionScan.findings.length === 1 ? "" : "s"}
                        </Badge>
                      )}
                    </div>
                    {sessionScan.findings.length > 0 ? (
                      <div className="divide-y divide-border/70 rounded-xl border border-border/70 bg-background/55">
                        {sessionScan.findings.map((finding) => (
                          <FindingRow key={`${sessionScan.id}-${finding.id}`} finding={finding} />
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
                        No injection or secret patterns detected in this session prompt.
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}

          {repoRisk.length > 0 ? (
            <Card className="border-border/70 bg-card/85 shadow-token-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <Database className="h-4 w-4 text-primary" aria-hidden />
                  Repository risk profile
                </CardTitle>
                <CardDescription>
                  Highest-risk repositories by live prompt and title scanning across the catalog.
                </CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-border/70 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-medium">Repository</th>
                      <th className="px-4 py-3 font-medium">Sessions</th>
                      <th className="px-4 py-3 font-medium">Critical</th>
                      <th className="px-4 py-3 font-medium">High</th>
                      <th className="px-4 py-3 font-medium">Medium</th>
                      <th className="px-4 py-3 font-medium">Top signal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {repoRisk.map((row) => (
                      <tr key={row.repo} className="align-top">
                        <td className="px-4 py-3 font-medium text-foreground">{row.repo}</td>
                        <td className="px-4 py-3 tabular-nums text-muted-foreground">{row.sessions}</td>
                        <td className="px-4 py-3">
                          {row.critical > 0 ? (
                            <span className="tabular-nums font-semibold text-destructive">{row.critical}</span>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {row.high > 0 ? (
                            <span className="tabular-nums font-semibold text-warning">{row.high}</span>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-muted-foreground">{row.medium}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {row.topFinding ?? "No adversarial signals"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          ) : null}

          <WorkflowRiskRegister />

          <ThreatDrills />

          <section className="grid gap-4 lg:grid-cols-7">
            <Card className="border-border/70 bg-card/85 shadow-token-sm lg:col-span-3">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-success" aria-hidden />
                  Control coverage
                </CardTitle>
                <CardDescription>Deterministic controls checked against this environment.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {mergedReport.coverage.map((check) => (
                  <div
                    key={check.check}
                    className="flex items-start gap-3 rounded-xl border border-border/70 bg-background/55 px-3.5 py-3"
                  >
                    {check.status === "pass" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                    ) : check.status === "warn" ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                    ) : (
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{check.check}</p>
                      <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{check.detail}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
              <Card className="border-border/70 bg-card/85 shadow-token-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    <ScanSearch className="h-4 w-4 text-primary" aria-hidden />
                    Prompt red-team scanner
                  </CardTitle>
                  <CardDescription>
                    Paste a prompt draft before you ship it to Jules. The scan flags injection patterns and credential material.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Textarea
                    value={promptDraft}
                    onChange={(event) => setPromptDraft(event.target.value)}
                    placeholder="Paste a prompt or session instruction to red-team it..."
                    className="min-h-28"
                    aria-label="Prompt to scan"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground">
                      {scanState === "findings"
                        ? `${promptFindings.length} risk finding${promptFindings.length === 1 ? "" : "s"} detected`
                        : "No scan run yet."}
                    </span>
                    <Button onClick={runPromptScan} disabled={!promptDraft.trim()}>
                      <Swords className="mr-2 h-4 w-4" aria-hidden />
                      Run scan
                    </Button>
                  </div>
                  {promptFindings.length > 0 ? (
                    <div className="divide-y divide-border/70 rounded-xl border border-border/70 bg-background/55">
                      {promptFindings.map((finding) => (
                        <FindingRow key={finding.id} finding={finding} />
                      ))}
                    </div>
                  ) : scanState === "clear" && promptDraft.trim() ? (
                    <div className="flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
                      No known injection or secret patterns found in this prompt.
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              <Card className="border-border/70 bg-card/85 shadow-token-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    <Swords className="h-4 w-4 text-warning" aria-hidden />
                    Attack scenarios
                  </CardTitle>
                  <CardDescription>Adversarial plays to defend against while running autonomous agent fleets.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-2">
                  {mergedReport.scenarios.map((scenario) => (
                    <div
                      key={scenario.name}
                      className="rounded-xl border border-border/70 bg-background/55 p-4 card-hover-lift"
                    >
                      <h3 className="text-sm font-semibold text-foreground">{scenario.name}</h3>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{scenario.description}</p>
                      <ul className="mt-3 space-y-1.5">
                        {scenario.mitigations.map((mitigation) => (
                          <li key={mitigation} className="flex gap-2 text-xs leading-5 text-muted-foreground">
                            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden />
                            <span>{mitigation}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </section>

          <Card className="border-border/70 bg-card/85 shadow-token-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                <ShieldAlert className="h-4 w-4 text-destructive" aria-hidden />
                Findings ledger
              </CardTitle>
              <CardDescription>
                {hasKey
                  ? "Includes live red-team scans of recent session titles and prompts."
                  : "Connect a Jules API key in Settings to include live session prompt scans."}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {mergedReport.findings.length === 0 ? (
                <EmptyState
                  icon={ShieldCheck}
                  title="No findings"
                  description="No known adversarial patterns were detected in this environment."
                  className="min-h-40"
                />
              ) : (
                <div className="divide-y divide-border/70">
                  {mergedReport.findings.map((finding) => (
                    <FindingRow key={`${finding.category}-${finding.id}`} finding={finding} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

export default function AdversarialPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <AdversarialPageInner />
    </Suspense>
  );
}
