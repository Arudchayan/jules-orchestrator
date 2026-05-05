"use client"

import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { useAppStore, type WorkflowStep } from "@/lib/store"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getJulesClient, getSourceId } from "@/lib/jules-api"
import { useEffect, useState, useMemo, useId } from "react"
import { Loader2 } from "lucide-react"
import { logger } from "@/lib/logger"

interface WorkflowStepEditorProps {
  step: Partial<WorkflowStep>
  onChange: (step: Partial<WorkflowStep>) => void
  onSave: () => void
  onCancel: () => void
  validationError?: string | null
}

type Source = ReturnType<typeof useAppStore>["sources"][0]

interface SessionStepFieldsProps {
  step: Partial<WorkflowStep>
  onChange: (step: Partial<WorkflowStep>) => void
  sources: Source[]
  isLoadingSources: boolean
  idPrefix: string
}

function getSelectedSourceName(step: Partial<WorkflowStep>, sourcesById: Map<string, Source>): string {
  return (
    (step.config?.source as string) ??
    (step.config?.sourceId ? sourcesById.get(step.config.sourceId as string)?.name : undefined) ??
    ""
  )
}

interface SourceSelectorFieldProps {
  step: Partial<WorkflowStep>
  onChange: (step: Partial<WorkflowStep>) => void
  sources: Source[]
  isLoadingSources: boolean
}

function SourceSelectorField({ step, onChange, sources, isLoadingSources }: SourceSelectorFieldProps) {
  const sourcesById = useMemo(() => {
    const map = new Map<string, Source>()
    for (const source of sources) {
      map.set(getSourceId(source), source)
    }
    return map
  }, [sources])

  const sourcesByName = useMemo(() => {
    const map = new Map<string, Source>()
    for (const source of sources) {
      map.set(source.name, source)
    }
    return map
  }, [sources])

  if (sources.length === 0 && !isLoadingSources) {
    return (
      <Input
        placeholder="Source ID (e.g. sources/abc123)"
        value={(step.config?.sourceId as string) || ""}
        onChange={(e) =>
          onChange({ ...step, config: { ...step.config, sourceId: e.target.value } })
        }
      />
    )
  }

  const resolvedSource = getSelectedSourceName(step, sourcesById)

  return (
    <Select
      value={resolvedSource}
      onValueChange={(value) => {
        const selectedSource = sourcesByName.get(value)
        const id = selectedSource ? getSourceId(selectedSource) : ""
        onChange({ ...step, config: { ...step.config, source: value, sourceId: id } })
      }}
      disabled={isLoadingSources}
    >
      <SelectTrigger aria-label="Select a source">
        {isLoadingSources ? (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading sources...</span>
          </div>
        ) : (
          <SelectValue placeholder="Select a source" />
        )}
      </SelectTrigger>
      <SelectContent>
        {sources.map((source) => (
          <SelectItem key={source.name} value={source.name}>
            {source.githubRepo
              ? `${source.githubRepo.owner}/${source.githubRepo.repo}`
              : source.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function SessionStepFields({ step, onChange, sources, isLoadingSources, idPrefix }: SessionStepFieldsProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={`${idPrefix}-prompt`} className="text-sm font-medium">Prompt Template</label>
      <Textarea
        id={`${idPrefix}-prompt`}
        placeholder="Describe the task for this step..."
        value={(step.config?.prompt as string) || ""}
        onChange={(e) =>
          onChange({ ...step, config: { ...step.config, prompt: e.target.value } })
        }
      />
      <SourceSelectorField
        step={step}
        onChange={onChange}
        sources={sources}
        isLoadingSources={isLoadingSources}
      />
      <div className="space-y-2 pt-2">
        <label htmlFor={`${idPrefix}-branch`} className="text-sm font-medium">Starting branch (optional)</label>
        <Input
          id={`${idPrefix}-branch`}
          placeholder="Starting branch (optional)"
          value={(step.config?.branch as string) || ""}
          onChange={(e) =>
            onChange({ ...step, config: { ...step.config, branch: e.target.value } })
          }
        />
      </div>
    </div>
  )
}

interface ConditionStepFieldsProps {
  step: Partial<WorkflowStep>
  onChange: (step: Partial<WorkflowStep>) => void
  idPrefix: string
}

interface ConditionRightValueFieldProps {
  step: Partial<WorkflowStep>
  onChange: (step: Partial<WorkflowStep>) => void
  idPrefix: string
}

function ConditionRightValueField({ step, onChange, idPrefix }: ConditionRightValueFieldProps) {
  if ((step.config?.operator as string) === "truthy") return null
  return (
    <div className="space-y-2">
      <label htmlFor={`${idPrefix}-right`} className="text-sm font-medium">Right Value</label>
      <Input
        id={`${idPrefix}-right`}
        placeholder="Value to compare against"
        value={(step.config?.right as string) || ""}
        onChange={(e) =>
          onChange({ ...step, config: { ...step.config, right: e.target.value } })
        }
      />
    </div>
  )
}

function ConditionStepFields({ step, onChange, idPrefix }: ConditionStepFieldsProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor={`${idPrefix}-left`} className="text-sm font-medium">Left Value</label>
        <Input
          id={`${idPrefix}-left`}
          placeholder='Use "$lastSessionState", "$lastStepType", or a literal value'
          value={(step.config?.left as string) || ""}
          onChange={(e) =>
            onChange({ ...step, config: { ...step.config, left: e.target.value } })
          }
        />
        <p className="text-xs text-muted-foreground">
          Variables: $lastSessionState, $lastSessionId, $lastStepType, $lastStepId
        </p>
      </div>
      <div className="space-y-2">
        <label htmlFor={`${idPrefix}-operator`} className="text-sm font-medium">Operator</label>
        <Select
          value={(step.config?.operator as string) || "truthy"}
          onValueChange={(value) =>
            onChange({ ...step, config: { ...step.config, operator: value } })
          }
        >
          <SelectTrigger id={`${idPrefix}-operator`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="truthy">Truthy (left value exists)</SelectItem>
            <SelectItem value="equals">Equals</SelectItem>
            <SelectItem value="not_equals">Not equals</SelectItem>
            <SelectItem value="contains">Contains</SelectItem>
            <SelectItem value="greater_than">Greater than</SelectItem>
            <SelectItem value="less_than">Less than</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <ConditionRightValueField step={step} onChange={onChange} idPrefix={idPrefix} />
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-if-true`} className="text-sm font-medium">If True → Step ID</label>
          <Input
            id={`${idPrefix}-if-true`}
            placeholder="Step ID to jump to if true"
            value={(step.conditionTrueStepId as string) || ""}
            onChange={(e) =>
              onChange({ ...step, conditionTrueStepId: e.target.value || undefined })
            }
          />
        </div>
        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-if-false`} className="text-sm font-medium">If False → Step ID</label>
          <Input
            id={`${idPrefix}-if-false`}
            placeholder="Step ID to jump to if false"
            value={(step.conditionFalseStepId as string) || ""}
            onChange={(e) =>
              onChange({ ...step, conditionFalseStepId: e.target.value || undefined })
            }
          />
        </div>
      </div>
    </div>
  )
}

interface DelayStepFieldsProps {
  step: Partial<WorkflowStep>
  onChange: (step: Partial<WorkflowStep>) => void
  idPrefix: string
}

function DelayStepFields({ step, onChange, idPrefix }: DelayStepFieldsProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={`${idPrefix}-delay`} className="text-sm font-medium">Delay (seconds)</label>
      <Input
        id={`${idPrefix}-delay`}
        type="number"
        min="0"
        value={(step.config?.delay as number) || 0}
        onChange={(e) =>
          onChange({ ...step, config: { ...step.config, delay: parseInt(e.target.value) || 0 } })
        }
      />
      <p className="text-xs text-muted-foreground">
        Pause workflow execution for this many seconds before continuing
      </p>
    </div>
  )
}

interface NotificationStepFieldsProps {
  step: Partial<WorkflowStep>
  onChange: (step: Partial<WorkflowStep>) => void
  idPrefix: string
}

function NotificationStepFields({ step, onChange, idPrefix }: NotificationStepFieldsProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={`${idPrefix}-message`} className="text-sm font-medium">Notification Message</label>
      <Textarea
        id={`${idPrefix}-message`}
        placeholder="What should the notification say?"
        value={(step.config?.message as string) || ""}
        onChange={(e) =>
          onChange({ ...step, config: { ...step.config, message: e.target.value } })
        }
      />
      <p className="text-xs text-muted-foreground">
        This message will appear as a toast notification when the step executes
      </p>
    </div>
  )
}

export function WorkflowStepEditor({
  step,
  onChange,
  onSave,
  onCancel,
  validationError,
}: WorkflowStepEditorProps) {
  const idPrefix = useId()
  const { sources, setSources } = useAppStore()
  const [isLoadingSources, setIsLoadingSources] = useState(false)

  useEffect(() => {
    if (sources.length === 0) {
      const client = getJulesClient()
      if (client) {
        setTimeout(() => setIsLoadingSources(true), 0)
        client
          .listSources()
          .then((data) => {
            if (data.sources) {
              setSources(data.sources)
            }
          })
          .catch((err) => {
            logger.error("Failed to fetch sources", err)
          })
          .finally(() => {
            setIsLoadingSources(false)
          })
      }
    }
  }, [sources.length, setSources])

  return (
    <div className="space-y-4 py-4">
      <div className="space-y-2">
        <label htmlFor={`${idPrefix}-step-type`} className="text-sm font-medium">Step Type</label>
        <Select
          value={step.type}
          onValueChange={(value) =>
            onChange({ ...step, type: value as WorkflowStep["type"] })
          }
        >
          <SelectTrigger id={`${idPrefix}-step-type`}>
            <SelectValue placeholder="Select step type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="session">Jules Session</SelectItem>
            <SelectItem value="condition">Condition</SelectItem>
            <SelectItem value="delay">Delay</SelectItem>
            <SelectItem value="notification">Notification</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {step.type === "session" && (
        <SessionStepFields
          step={step}
          onChange={onChange}
          sources={sources}
          isLoadingSources={isLoadingSources}
          idPrefix={idPrefix}
        />
      )}

      {step.type === "condition" && (
        <ConditionStepFields step={step} onChange={onChange} idPrefix={idPrefix} />
      )}

      {step.type === "delay" && (
        <DelayStepFields step={step} onChange={onChange} idPrefix={idPrefix} />
      )}

      {step.type === "notification" && (
        <NotificationStepFields step={step} onChange={onChange} idPrefix={idPrefix} />
      )}

      {validationError && (
        <p className="text-sm text-destructive">{validationError}</p>
      )}

      <div className="flex gap-2 justify-end pt-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onSave}>Save Changes</Button>
      </div>
    </div>
  )
}
