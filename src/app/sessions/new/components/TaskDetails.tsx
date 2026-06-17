"use client"

import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

interface TaskDetailsProps {
  title: string
  setTitle: (value: string) => void
  prompt: string
  setPrompt: (value: string) => void
  showErrors: boolean
  validationErrors: Record<string, string>
  setShowErrors: (value: boolean) => void
}

function TitleField({
  title,
  setTitle,
  setShowErrors,
  showErrors,
  validationErrors,
}: {
  title: string
  setTitle: (value: string) => void
  setShowErrors: (value: boolean) => void
  showErrors: boolean
  validationErrors: Record<string, string>
}) {
  const titleInputId = "session-title"
  const titleCountId = "session-title-count"
  const titleErrorId = "session-title-error"

  return (
    <div className="space-y-2">
      <label htmlFor={titleInputId} className="text-sm font-medium">
        Title <span className="text-destructive">*</span>
      </label>
      <Input
        id={titleInputId}
        placeholder="e.g., Add unit tests for auth module"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => setShowErrors(true)}
        className={showErrors && validationErrors.title ? "border-destructive" : ""}
        aria-describedby={showErrors && validationErrors.title ? `${titleCountId} ${titleErrorId}` : titleCountId}
      />
      {showErrors && validationErrors.title && (
        <p id={titleErrorId} role="alert" aria-live="assertive" className="text-xs text-destructive">{validationErrors.title}</p>
      )}
      <p id={titleCountId} className="text-xs text-muted-foreground text-right">
        {title.length} characters
      </p>
    </div>
  )
}

function PromptField({
  prompt,
  setPrompt,
  setShowErrors,
  showErrors,
  validationErrors,
}: {
  prompt: string
  setPrompt: (value: string) => void
  setShowErrors: (value: boolean) => void
  showErrors: boolean
  validationErrors: Record<string, string>
}) {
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
        <p id={promptErrorId} role="alert" aria-live="assertive" className="text-xs text-destructive">{validationErrors.prompt}</p>
      )}
      <p id={promptCountId} className="text-xs text-muted-foreground text-right">
        {prompt.length} characters
      </p>
    </div>
  )
}

export function TaskDetails({
  title,
  setTitle,
  prompt,
  setPrompt,
  showErrors,
  validationErrors,
  setShowErrors,
}: TaskDetailsProps) {
  return (
    <div className="space-y-4">
      <TitleField
        title={title}
        setTitle={setTitle}
        setShowErrors={setShowErrors}
        showErrors={showErrors}
        validationErrors={validationErrors}
      />
      <PromptField
        prompt={prompt}
        setPrompt={setPrompt}
        setShowErrors={setShowErrors}
        showErrors={showErrors}
        validationErrors={validationErrors}
      />
    </div>
  )
}
