"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

type WorkflowsCreateCardProps = {
  name: string
  description: string
  onNameChange: (value: string) => void
  onDescriptionChange: (value: string) => void
  onCancel: () => void
  onCreate: () => void
}

export function WorkflowsCreateCard({
  name,
  description,
  onNameChange,
  onDescriptionChange,
  onCancel,
  onCreate,
}: WorkflowsCreateCardProps) {
  return (
    <Card className="rounded-[1.75rem] border-primary/25 bg-card/85 shadow-token-sm">
      <CardHeader className="space-y-2 border-b border-border/70">
        <CardTitle className="text-xl tracking-tight">Create workflow</CardTitle>
        <p className="text-sm text-muted-foreground">
          Name and describe the workflow, then create it below.
        </p>
      </CardHeader>
      <CardContent className="grid gap-4 p-5 md:grid-cols-[minmax(0,1fr)_240px] md:p-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="workflow-name">Workflow name</Label>
            <Input
              id="workflow-name"
              placeholder="Workflow name"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              className="h-11 rounded-2xl border-border/80 bg-background/85 shadow-token-sm"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="workflow-description">Workflow description</Label>
            <Textarea
              id="workflow-description"
              placeholder="Describe the orchestration you want to automate"
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              className="min-h-[140px] rounded-2xl border-border/80 bg-background/85 shadow-token-sm"
            />
          </div>
        </div>

        <div className="flex flex-col justify-end gap-2 rounded-[1.5rem] border border-border/70 bg-muted/35 p-4 shadow-token-sm">
          <div className="flex gap-2 justify-end">
            <Button variant="outline" className="rounded-xl" onClick={onCancel}>
              Cancel
            </Button>
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex" tabIndex={!name ? 0 : -1}>
                    <Button
                      className="rounded-xl"
                      onClick={!name ? undefined : onCreate}
                      disabled={!name}
                    >
                      Create
                    </Button>
                  </span>
                </TooltipTrigger>
                {!name && (
                  <TooltipContent side="top">
                    Enter a workflow name first
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
