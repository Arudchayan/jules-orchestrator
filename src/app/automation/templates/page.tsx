"use client";

import { useState } from "react";
import { FileText, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AUTOMATION_STARTER_TEMPLATES } from "@/modules/automation/templates";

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
        description="Metadata-only workflow starters for common operator automations."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {AUTOMATION_STARTER_TEMPLATES.map((template) => (
          <Card key={template.id} className="rounded-[1.5rem]">
            <CardHeader>
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <CardTitle>{template.name}</CardTitle>
              <CardDescription>{template.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">{template.trigger}</Badge>
                <Badge variant="outline">{template.category}</Badge>
                <Badge variant="outline">{template.steps.length} steps</Badge>
                {template.tags.map((tag) => (
                  <Badge key={tag} variant="outline">
                    {tag}
                  </Badge>
                ))}
              </div>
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
        ))}
      </div>
    </div>
  );
}
