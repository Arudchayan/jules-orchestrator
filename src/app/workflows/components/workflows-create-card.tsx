"use client"

import { Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

type WorkflowsCreateCardProps = {
  name: string
  description: string
  isGenerating: boolean
  onNameChange: (value: string) => void
  onDescriptionChange: (value: string) => void
  onGenerate: () => void
  onCancel: () => void
  onCreate: () => void
}

export function WorkflowsCreateCard({
  name,
  description,
  isGenerating,
  onNameChange,
  onDescriptionChange,
  onGenerate,
  onCancel,
  onCreate,
}: WorkflowsCreateCardProps) {
  return (
    <Card className="rounded-[1.75rem] border-primary/25 bg-card/85 shadow-sm shadow-black/5">
      <CardHeader className="space-y-2 border-b border-border/70">
        <CardTitle className="text-xl tracking-tight">Create workflow</CardTitle>
        <p className="text-sm text-muted-foreground">
          Name and describe the workflow, then create or use AI below.
        </p>
      </CardHeader>
      <CardContent className="grid gap-4 p-5 md:grid-cols-[minmax(0,1fr)_240px] md:p-6">
        <div className="space-y-4">
          <Input
            placeholder="Workflow name"
            aria-label="Workflow name"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            className="h-11 rounded-2xl border-border/80 bg-background/85 shadow-sm shadow-black/5"
          />
          <Textarea
            placeholder="Describe the orchestration you want to automate"
            aria-label="Workflow description"
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            className="min-h-[140px] rounded-2xl border-border/80 bg-background/85 shadow-sm shadow-black/5"
          />
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-[1.5rem] border border-border/70 bg-muted/35 p-4 shadow-sm shadow-black/5">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Creation mode
            </h3>
            <p className="text-sm text-muted-foreground">AI draft from description, or blank workflow.</p>
          </div>

          <Button
            variant="secondary"
            onClick={onGenerate}
            disabled={!description.trim() || isGenerating}
            className="h-11 w-full rounded-xl"
          >
            {isGenerating ? (
              <Spinner className="mr-2 h-4 w-4" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" />
            )}
            Generate with AI
          </Button>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" className="rounded-xl" onClick={onCancel}>
              Cancel
            </Button>
            <Button className="rounded-xl" onClick={onCreate} disabled={!name}>
              Create
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
