"use client";

import * as React from "react";
import { ExternalLink, ShieldAlert, Workflow as WorkflowIcon } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAppStore } from "@/lib/store";
import { analyzeWorkflowRisk, type AdversarialFinding } from "@/modules/adversarial";

type WorkflowRiskRow = {
  id: string;
  name: string;
  steps: number;
  findings: AdversarialFinding[];
  critical: number;
  high: number;
  medium: number;
  topFinding: string | null;
};

export function WorkflowRiskRegister() {
  const workflows = useAppStore((state) => state.workflows ?? []);

  const rows = React.useMemo<WorkflowRiskRow[]>(() => {
    return workflows
      .map((workflow) => {
        const findings = analyzeWorkflowRisk({
          id: workflow.id,
          name: workflow.name,
          steps: workflow.steps.map((step) => ({
            type: step.type,
            name: step.name,
            config: step.config,
          })),
        });
        const critical = findings.filter((finding) => finding.severity === "critical").length;
        const high = findings.filter((finding) => finding.severity === "high").length;
        const medium = findings.filter((finding) => finding.severity === "medium").length;
        return {
          id: workflow.id,
          name: workflow.name,
          steps: workflow.steps.length,
          findings,
          critical,
          high,
          medium,
          topFinding: findings[0]?.title ?? null,
        };
      })
      .sort((a, b) => b.critical * 3 + b.high * 2 + b.medium - (a.critical * 3 + a.high * 2 + a.medium));
  }, [workflows]);

  return (
    <Card className="border-border/70 bg-card/85 shadow-token-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          <WorkflowIcon className="h-4 w-4 text-primary" aria-hidden />
          Workflow risk register
        </CardTitle>
        <CardDescription>
          Local workflow definitions analyzed for high-impact steps, config signals, and missing approval gates.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <ShieldAlert className="h-8 w-8 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-sm font-medium text-foreground">No workflows to analyze</p>
            <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
              Create a workflow in the automation surface and it will appear here with an adversarial risk profile.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border/70 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Workflow</th>
                  <th className="px-4 py-3 font-medium">Steps</th>
                  <th className="px-4 py-3 font-medium">Critical</th>
                  <th className="px-4 py-3 font-medium">High</th>
                  <th className="px-4 py-3 font-medium">Medium</th>
                  <th className="px-4 py-3 font-medium">Top signal</th>
                  <th className="px-4 py-3 font-medium">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {rows.map((row) => (
                  <tr key={row.id} className="align-top">
                    <td className="px-4 py-3 font-medium text-foreground">{row.name}</td>
                    <td className="px-4 py-3 tabular-nums text-muted-foreground">{row.steps}</td>
                    <td className="px-4 py-3">
                      {row.critical > 0 ? (
                        <Badge className="border border-destructive/40 bg-destructive/10 text-destructive">
                          {row.critical}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.high > 0 ? (
                        <Badge className="border border-warning/40 bg-warning/10 text-warning">{row.high}</Badge>
                      ) : (
                        <span className="text-muted-foreground">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-muted-foreground">{row.medium}</td>
                    <td className="max-w-[280px] truncate px-4 py-3 text-xs text-muted-foreground">
                      {row.topFinding ?? "No adversarial signals"}
                    </td>
                    <td className="px-4 py-3">
                      <Button asChild variant="outline" size="sm" className="h-8 rounded-lg px-2.5 text-xs">
                        <Link href={`/workflows/${row.id}`}>
                          <ExternalLink className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                          Editor
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
