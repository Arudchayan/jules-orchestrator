"use client";

import { useState } from "react";
import {
  CalendarClock,
  FileText,
  Hand,
  ListChecks,
  Loader2,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Webhook,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";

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
import { AUTOMATION_STARTER_TEMPLATES } from "@/modules/automation/templates";
import { analyzeWorkflowRisk } from "@/modules/adversarial";

const CATEGORY_META: Record<
  string,
  { icon: typeof FileText; accent: string }
> = {
  linear: { icon: ListChecks, accent: "text-info bg-info/10" },
  quality: { icon: ShieldCheck, accent: "text-success bg-success/10" },
  maintenance: { icon: Wrench, accent: "text-primary bg-primary/10" },
  inbox: { icon: Hand, accent: "text-warning bg-warning/10" },
  hygiene: { icon: CalendarClock, accent: "text-chart-4 bg-chart-4/10" },
};

const TRIGGER_ICONS = {
  manual: Play,
  schedule: CalendarClock,
  webhook: Webhook,
} as const;

function stepTypeLabel(type: string): string {
  return type.replace(/_/g, " ");
}

export default function AutomationTemplatesPage() {
  const [creatingTemplateId, setCreatingTemplateId] = useState<string | null>(null);

  async function createFromTemplate(template: (typeof AUTOMATION_STARTER_TEMPLATES)[number]) {
    setCreatingTemplateId(template.id);
    try {
      const response = await fetch("/api/automation/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: template.name,
          description: template.description,
          isActive: true,
          steps: template.steps,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { workflow?: { id: string }; error?: string };
      if (!response.ok || !data.workflow) {
        throw new Error(data.error ?? "Unable to create workflow from template.");
      }
      toast.success("Workflow created", {
        description: `${template.name} is ready in durable automation.`,
      });
    } catch (error) {
      toast.error("Template not created", {
        description: error instanceof Error ? error.message : "Unable to create workflow from template.",
      });
    } finally {
      setCreatingTemplateId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Starter templates"
        eyebrow="Automation"
        description="Battle-tested workflow starters with built-in adversarial risk profiles for every template."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {AUTOMATION_STARTER_TEMPLATES.map((template) => {
          const categoryMeta = CATEGORY_META[template.category] ?? {
            icon: FileText,
            accent: "text-primary bg-primary/10",
          };
          const TriggerIcon = TRIGGER_ICONS[template.trigger] ?? Play;
          const riskFindings = analyzeWorkflowRisk({
            id: template.id,
            name: template.name,
            steps: template.steps,
          });
          const hasRisk = riskFindings.some(
            (finding) => finding.severity === "critical" || finding.severity === "high",
          );

          return (
            <Card
              key={template.id}
              className="card-hover-lift overflow-hidden rounded-[1.5rem] border-border/70 bg-card-gradient shadow-token-sm"
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`mb-3 flex h-11 w-11 items-center justify-center rounded-2xl shadow-token-sm ${categoryMeta.accent}`}
                  >
                    <categoryMeta.icon className="h-5 w-5" />
                  </div>
                  {riskFindings.length > 0 ? (
                    <Badge
                      variant="outline"
                      className={hasRisk ? "border-warning/40 bg-warning/10 text-warning" : "border-success/40 bg-success/10 text-success"}
                      title={riskFindings[0].title}
                    >
                      <ShieldAlert className="mr-1 h-3 w-3" aria-hidden />
                      {hasRisk ? "Risk" : "Reviewed"}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-success/40 bg-success/10 text-success">
                      <ShieldCheck className="mr-1 h-3 w-3" aria-hidden />
                      Approved
                    </Badge>
                  )}
                </div>
                <CardTitle className="text-lg">{template.name}</CardTitle>
                <CardDescription className="line-clamp-2">{template.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary" className="gap-1.5 capitalize">
                    <TriggerIcon className="h-3 w-3" aria-hidden />
                    {template.trigger}
                  </Badge>
                  <Badge variant="outline" className="capitalize">
                    {template.category}
                  </Badge>
                  <Badge variant="outline">{template.steps.length} steps</Badge>
                  {template.tags.slice(0, 3).map((tag) => (
                    <Badge key={tag} variant="outline">
                      {tag}
                    </Badge>
                  ))}
                </div>

                <div className="space-y-1.5 rounded-xl border border-border/70 bg-background/55 p-3">
                  {template.steps.slice(0, 3).map((step, index) => (
                    <div key={step.id} className="flex items-center gap-2 text-xs">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-[10px] font-bold text-muted-foreground">
                        {index + 1}
                      </span>
                      <span className="truncate font-medium text-foreground">
                        {step.name || stepTypeLabel(step.type)}
                      </span>
                      <span className="ml-auto shrink-0 text-[10px] uppercase tracking-wider text-muted-foreground">
                        {stepTypeLabel(step.type)}
                      </span>
                    </div>
                  ))}
                  {template.steps.length > 3 ? (
                    <p className="pl-7 text-[10px] text-muted-foreground">
                      +{template.steps.length - 3} more steps
                    </p>
                  ) : null}
                </div>

                {riskFindings[0] ? (
                  <p className="flex gap-2 text-xs leading-5 text-muted-foreground">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden />
                    <span>{riskFindings[0].title}</span>
                  </p>
                ) : (
                  <p className="flex gap-2 text-xs leading-5 text-muted-foreground">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden />
                    <span>Approval and safety gates are in place for this template.</span>
                  </p>
                )}

                <Button
                  className="w-full rounded-xl"
                  onClick={() => void createFromTemplate(template)}
                  disabled={creatingTemplateId === template.id}
                >
                  {creatingTemplateId === template.id ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="mr-2 h-4 w-4" />
                  )}
                  Create workflow
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
