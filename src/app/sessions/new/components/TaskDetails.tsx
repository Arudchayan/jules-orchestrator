"use client"

import { useMemo } from "react"
import { ShieldAlert } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { analyzePromptRisk } from "@/modules/adversarial"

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
  const shieldFindings = useMemo(() => {
    if (!prompt.trim()) return []
    return analyzePromptRisk(prompt).slice(0, 4)
  }, [prompt])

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
      {shieldFindings.length > 0 ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-warning/35 bg-warning/8 p-3 text-xs text-foreground"
        >
          <p className="flex items-center gap-2 font-semibold text-warning">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
            Prompt shield
          </p>
          <ul className="mt-2 space-y-1.5">
            {shieldFindings.map((finding) => (
              <li key={finding.id} className="flex gap-2 leading-5">
                <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-warning" aria-hidden />
                <span>
                  <span className="font-medium">{finding.title}</span>
                  <span className="text-muted-foreground"> - {finding.remediation}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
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
