import { FileText } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AUTOMATION_STARTER_TEMPLATES } from "@/modules/automation/templates";

export default function AutomationTemplatesPage() {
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
            <CardContent className="flex flex-wrap gap-2">
              <Badge variant="secondary">{template.trigger}</Badge>
              <Badge variant="outline">{template.category}</Badge>
              {template.tags.map((tag) => (
                <Badge key={tag} variant="outline">
                  {tag}
                </Badge>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
