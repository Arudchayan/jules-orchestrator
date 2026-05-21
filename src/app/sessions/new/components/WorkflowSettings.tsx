"use client"

interface WorkflowSettingsProps {
  requireApproval: boolean
  setRequireApproval: (value: boolean) => void
  autoCreatePR: boolean
  setAutoCreatePR: (value: boolean) => void
  showErrors: boolean
  validationErrors: Record<string, string>
}

export function WorkflowSettings({
  requireApproval,
  setRequireApproval,
  autoCreatePR,
  setAutoCreatePR,
  showErrors,
  validationErrors,
}: WorkflowSettingsProps) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">Workflow Settings</p>
      <label className="flex cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={requireApproval}
          onChange={(e) => setRequireApproval(e.target.checked)}
          className="h-4 w-4 rounded border-input bg-background"
        />
        <span className="text-sm text-muted-foreground">
          Require plan approval before execution
        </span>
      </label>
      <label className="flex cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={autoCreatePR}
          onChange={(e) => setAutoCreatePR(e.target.checked)}
          aria-describedby={showErrors && validationErrors.autoCreatePR ? "auto-create-pr-error" : undefined}
          className="h-4 w-4 rounded border-input bg-background"
        />
        <span className="text-sm text-muted-foreground">
          Automatically create pull request
        </span>
      </label>
      {showErrors && validationErrors.autoCreatePR && (
        <p id="auto-create-pr-error" role="alert" aria-live="assertive" className="text-xs text-destructive">{validationErrors.autoCreatePR}</p>
      )}
    </div>
  )
}
