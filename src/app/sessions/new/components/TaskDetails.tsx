"use client"

import { Textarea } from "@/components/ui/textarea"

interface TaskDetailsProps {
  prompt: string
  setPrompt: (value: string) => void
  showErrors: boolean
  validationErrors: Record<string, string>
  setShowErrors: (value: boolean) => void
}

export function TaskDetails({
  prompt,
  setPrompt,
  showErrors,
  validationErrors,
  setShowErrors,
}: TaskDetailsProps) {
  const promptInputId = "session-prompt"
  const promptErrorId = "session-prompt-error"
  const promptCountId = "session-prompt-count"

  return (
    <div className="space-y-2">
      <label htmlFor={promptInputId} className="text-sm font-medium">
        Prompt <span className="text-destructive">*</span>
      </label>
      <Textarea
        id={promptInputId}
        placeholder="Describe the task in detail. Be specific about what you want Jules to accomplish..."
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onBlur={() => setShowErrors(true)}
        className={`min-h-[150px] ${showErrors && validationErrors.prompt ? "border-destructive" : ""}`}
        aria-describedby={showErrors && validationErrors.prompt ? `${promptCountId} ${promptErrorId}` : promptCountId}
      />
      {showErrors && validationErrors.prompt && (
        <p id={promptErrorId} className="text-xs text-destructive">{validationErrors.prompt}</p>
      )}
      <p id={promptCountId} className="text-xs text-muted-foreground text-right">
        {prompt.length} characters
      </p>
    </div>
  )
}
