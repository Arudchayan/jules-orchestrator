"use client";

import * as React from "react";
import { CheckCircle2, Gamepad2, RotateCcw, Swords, XCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  drillById,
  evaluateDrill,
  THREAT_DRILLS,
  type DrillResult,
} from "@/modules/adversarial/drills";
import {
  computeCommanderRank,
  loadDrillProgress,
  mergeDrillResult,
  saveDrillProgress,
  summarizeDrillProgress,
  type DrillProgress,
} from "@/modules/adversarial/drill-progress";

const DIFFICULTY_LABELS = {
  cadet: "Cadet",
  operator: "Operator",
  sentinel: "Sentinel",
} as const;

function DrillGrade({ result }: { result: DrillResult }) {
  const color =
    result.percentage >= 75 ? "hsl(var(--success))" : result.percentage >= 50 ? "hsl(var(--warning))" : "hsl(var(--destructive))";

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-border/70 bg-background/55 p-5">
      <div className="relative flex size-32 items-center justify-center">
        <svg className="size-32 -rotate-90" viewBox="0 0 120 120" aria-hidden>
          <circle cx="60" cy="60" r="52" fill="none" stroke="hsl(var(--border))" strokeWidth="9" />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 52}
            strokeDashoffset={2 * Math.PI * 52 * (1 - result.percentage / 100)}
            style={{ transition: "stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold tracking-tight">{result.grade}</span>
          <span className="tabular-nums text-xs text-muted-foreground">{result.percentage}%</span>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        {result.earned} of {result.maxScore} security points earned
      </p>
    </div>
  );
}

export function ThreatDrills() {
  const [selectedId, setSelectedId] = React.useState<string>(THREAT_DRILLS[0].id);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [result, setResult] = React.useState<DrillResult | null>(null);
  const [progress, setProgress] = React.useState<DrillProgress>(() =>
    typeof window === "undefined" ? {} : loadDrillProgress(),
  );

  React.useEffect(() => {
    saveDrillProgress(progress);
  }, [progress]);

  const drill = drillById(selectedId) ?? THREAT_DRILLS[0];

  const selectDrill = (id: string) => {
    setSelectedId(id);
    setAnswers({});
    setResult(null);
  };

  const answeredCount = drill.questions.filter((question) => answers[question.id]).length;
  const allAnswered = answeredCount === drill.questions.length;
  const rank = computeCommanderRank(progress);
  const summary = summarizeDrillProgress(progress);

  const submitDrill = () => {
    const nextResult = evaluateDrill(drill, answers);
    setResult(nextResult);
    setProgress((current) => mergeDrillResult(current, nextResult));
  };

  return (
    <Card className="border-border/70 bg-card-gradient shadow-token-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          <Gamepad2 className="h-4 w-4 text-primary" aria-hidden />
          Threat drills
        </CardTitle>
        <CardDescription>
          Play through adversarial scenarios and make the calls a hardened operator would make.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 rounded-2xl border border-border/70 bg-background/55 p-4 sm:grid-cols-3">
          <div className="space-y-1">
            <p className="ui-label-caps tracking-wide text-muted-foreground">Commander rank</p>
            <p className="text-lg font-semibold text-foreground">{rank.label}</p>
          </div>
          <div className="space-y-1">
            <p className="ui-label-caps tracking-wide text-muted-foreground">Drills completed</p>
            <p className="tabular-nums text-lg font-semibold text-foreground">
              {summary.completed} / {THREAT_DRILLS.length}
            </p>
          </div>
          <div className="space-y-1">
            <p className="ui-label-caps tracking-wide text-muted-foreground">Training score</p>
            <p className="tabular-nums text-lg font-semibold text-foreground">
              {summary.totalPercentage}% · {summary.totalEarned}/{summary.totalMax} pts
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Select a drill">
          {THREAT_DRILLS.map((candidate) => (
            <Button
              key={candidate.id}
              size="sm"
              variant={candidate.id === selectedId ? "default" : "outline"}
              className="h-9 rounded-full px-3 text-xs"
              onClick={() => selectDrill(candidate.id)}
              aria-pressed={candidate.id === selectedId}
            >
              {candidate.title}
              <Badge
                variant="outline"
                className="ml-2 border-border/70 bg-background/60 px-1.5 py-0 text-[9px] uppercase tracking-wider text-muted-foreground"
              >
                {DIFFICULTY_LABELS[candidate.difficulty]}
              </Badge>
            </Button>
          ))}
        </div>

        <div className="rounded-2xl border border-border/70 bg-background/55 p-4">
          <p className="text-sm font-semibold text-foreground">{drill.title}</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{drill.description}</p>
        </div>

        {result ? (
          <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
            <DrillGrade result={result} />
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-foreground">Review</h3>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-full text-xs"
                  onClick={() => {
                    setAnswers({});
                    setResult(null);
                  }}
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  Retry drill
                </Button>
              </div>
              {result.missed.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
                  Every decision matched the hardened playbook.
                </div>
              ) : (
                <div className="divide-y divide-border/70 rounded-xl border border-border/70 bg-background/55">
                  {result.missed.map((question) => {
                    const chosen = question.choices.find((choice) => choice.id === answers[question.id]);
                    const accepted = question.choices.find((choice) => choice.accepted);
                    return (
                      <div key={question.id} className="space-y-2 p-4">
                        <p className="text-sm font-medium text-foreground">{question.prompt}</p>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {chosen ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-destructive">
                              <XCircle className="h-3.5 w-3.5" aria-hidden />
                              {chosen.label}
                            </span>
                          ) : (
                            <span className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-warning">
                              No answer selected
                            </span>
                          )}
                          {accepted ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-success/40 bg-success/10 px-2.5 py-1 text-success">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                              {accepted.label}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs leading-5 text-muted-foreground">
                          {accepted?.rationale}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {drill.questions.map((question, index) => {
                const selected = answers[question.id];
                return (
                  <fieldset key={question.id} className="rounded-2xl border border-border/70 bg-background/55 p-4">
                    <legend className="sr-only">Question {index + 1}</legend>
                    <div className="flex items-start gap-3">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">{question.prompt}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{question.context}</p>
                      </div>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      {question.choices.map((choice) => (
                        <button
                          key={choice.id}
                          type="button"
                          aria-pressed={selected === choice.id}
                          onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: choice.id }))}
                          className={`rounded-xl border px-3 py-2.5 text-left text-xs leading-5 transition-colors ${
                            selected === choice.id
                              ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary/30"
                              : "border-border bg-muted/15 text-muted-foreground hover:border-muted-foreground/40 hover:bg-muted/30"
                          }`}
                        >
                          {choice.label}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {answeredCount} of {drill.questions.length} decisions made
              </p>
              <Button onClick={submitDrill} disabled={!allAnswered}>
                <Swords className="mr-2 h-4 w-4" aria-hidden />
                Submit decisions
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
