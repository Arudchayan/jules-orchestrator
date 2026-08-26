"use client"

import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { useAppStore, type WorkflowStep } from "@/lib/store"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getJulesClient, getSourceId } from "@/modules/jules-bridge"
import { useEffect, useState, useMemo, useId } from "react"
import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react"
import { analyzeWorkflowRisk } from "@/modules/adversarial"

interface WorkflowStepEditorProps {
  step: Partial<WorkflowStep>
  onChange: (step: Partial<WorkflowStep>) => void
  onSave: () => void
  onCancel: () => void
  validationError?: string | null
}

export function WorkflowStepEditor({
  step,
  onChange,
  onSave,
  onCancel,
  validationError,
}: WorkflowStepEditorProps) {
  const idPrefix = useId()
  const sources = useAppStore((s) => s.sources)
  const setSources = useAppStore((s) => s.setSources)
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
            console.error("Failed to fetch sources", err)
          })
          .finally(() => {
            setIsLoadingSources(false)
          })
      }
    }
  }, [sources.length, setSources])

  const sourcesById = useMemo(() => {
    const map = new Map<string, typeof sources[0]>();
    for (const source of sources) {
      map.set(getSourceId(source), source);
    }
    return map;
  }, [sources]);

  const sourcesByName = useMemo(() => {
    const map = new Map<string, typeof sources[0]>();
    for (const source of sources) {
      map.set(source.name, source);
    }
    return map;
  }, [sources]);

  const riskFindings = useMemo(() => {
    const type = step.type
    if (!type) return []
    return analyzeWorkflowRisk({
      id: "step-editor-preview",
      name: step.name ?? "Step preview",
      steps: [{ type, name: step.name, config: step.config ?? {} }],
    })
  }, [step.type, step.name, step.config]);

  return (
    <div className="space-y-4 py-4">
      {riskFindings.length > 0 ? (
        <div className="rounded-2xl border border-warning/35 bg-warning/8 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ShieldAlert className="h-4 w-4 text-warning" aria-hidden />
            Step risk signal
          </p>
          <div className="mt-2 space-y-1.5">
            {riskFindings.slice(0, 2).map((finding) => (
              <p key={finding.id} className="flex gap-2 text-xs leading-5 text-muted-foreground">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-warning" aria-hidden />
                <span>
                  <span className="font-medium text-foreground">{finding.title}</span>
                  <span> - {finding.remediation}</span>
                </span>
              </p>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-2xl border border-success/25 bg-success/8 px-3 py-2.5 text-xs text-success">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
          No high-impact approval gaps detected in this step configuration.
        </div>
      )}
      <div className="space-y-2">
        <label htmlFor={`${idPrefix}-step-type`} className="text-sm font-medium">Step Type</label>
        <Select
          value={step.type}
          onValueChange={(value) =>
            onChange({
              ...step,
              type: value as WorkflowStep["type"],
            })
          }
        >
          <SelectTrigger id={`${idPrefix}-step-type`}>
            <SelectValue placeholder="Select step type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="create_session">Create Jules session</SelectItem>
            <SelectItem value="wait_state">Wait for state</SelectItem>
            <SelectItem value="notify">Notify</SelectItem>
            <SelectItem value="condition">Condition</SelectItem>
            <SelectItem value="approval">Approval</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {(step.type === "create_session" || step.type === "session") && (
        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-prompt`} className="text-sm font-medium">Prompt Template</label>
          <Textarea
            id={`${idPrefix}-prompt`}
            placeholder="Describe the task for this step..."
            value={(step.config?.prompt as string) || ""}
            onChange={(e) =>
              onChange({
                ...step,
                config: { ...step.config, prompt: e.target.value },
              })
            }
          />
          <div className="space-y-2 pt-2">
            <label htmlFor={`${idPrefix}-source`} className="text-sm font-medium">Source</label>
            {sources.length > 0 || isLoadingSources ? (
              <Select
                value={
                  (step.config?.source as string) ??
                  (step.config?.sourceId ? sourcesById.get(step.config.sourceId as string)?.name : undefined) ??
                  ""
                }
                onValueChange={(value) => {
                  const selectedSource = sourcesByName.get(value)
                  const id = selectedSource ? getSourceId(selectedSource) : ""
                  onChange({
                    ...step,
                    config: {
                      ...step.config,
                      source: value,
                      sourceId: id,
                    },
                  })
                }}
                disabled={isLoadingSources}
              >
                <SelectTrigger id={`${idPrefix}-source`}>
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
            ) : (
              <Input
                id={`${idPrefix}-source`}
                placeholder="Source ID (e.g. sources/abc123)"
                value={(step.config?.sourceId as string) || ""}
                onChange={(e) =>
                  onChange({
                    ...step,
                    config: { ...step.config, sourceId: e.target.value },
                  })
                }
              />
            )}
          </div>
          <div className="space-y-2 pt-2">
            <label htmlFor={`${idPrefix}-branch`} className="text-sm font-medium">Starting branch (optional)</label>
            <Input
              id={`${idPrefix}-branch`}
              placeholder="Starting branch (optional)"
              value={(step.config?.branch as string) || ""}
              onChange={(e) =>
                onChange({
                  ...step,
                  config: { ...step.config, branch: e.target.value },
                })
              }
            />
          </div>
        </div>
      )}

      {step.type === "condition" && (
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor={`${idPrefix}-left`} className="text-sm font-medium">Left Value</label>
            <Input
              id={`${idPrefix}-left`}
              aria-describedby={`${idPrefix}-left-description`}
              placeholder='Use "$lastSessionState", "$lastStepType", or a literal value'
              value={(step.config?.left as string) || ""}
              onChange={(e) =>
                onChange({
                  ...step,
                  config: { ...step.config, left: e.target.value },
                })
              }
            />
            <p id={`${idPrefix}-left-description`} className="text-xs text-muted-foreground">
              Variables: $lastSessionState, $lastSessionId, $lastStepType, $lastStepId
            </p>
          </div>
          <div className="space-y-2">
            <label htmlFor={`${idPrefix}-operator`} className="text-sm font-medium">Operator</label>
            <Select
              value={(step.config?.operator as string) || "truthy"}
              onValueChange={(value) =>
                onChange({
                  ...step,
                  config: { ...step.config, operator: value },
                })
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
          {(step.config?.operator as string) !== "truthy" && (
            <div className="space-y-2">
              <label htmlFor={`${idPrefix}-right`} className="text-sm font-medium">Right Value</label>
              <Input
                id={`${idPrefix}-right`}
                placeholder="Value to compare against"
                value={(step.config?.right as string) || ""}
                onChange={(e) =>
                  onChange({
                    ...step,
                    config: { ...step.config, right: e.target.value },
                  })
                }
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor={`${idPrefix}-if-true`} className="text-sm font-medium">If True → Step ID</label>
              <Input
                id={`${idPrefix}-if-true`}
                placeholder="Step ID to jump to if true"
                value={(step.conditionTrueStepId as string) || ""}
                onChange={(e) =>
                  onChange({
                    ...step,
                    conditionTrueStepId: e.target.value || undefined,
                  })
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
                  onChange({
                    ...step,
                    conditionFalseStepId: e.target.value || undefined,
                  })
                }
              />
            </div>
          </div>
        </div>
      )}

      {step.type === "approval" && (
        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-approval-message`} className="text-sm font-medium">Approval prompt</label>
          <Textarea
            id={`${idPrefix}-approval-message`}
            placeholder="Describe what an operator must approve before this run continues..."
            value={(step.config?.message as string) || ""}
            onChange={(e) =>
              onChange({
                ...step,
                config: { ...step.config, message: e.target.value },
              })
            }
          />
          <p className="text-xs text-muted-foreground">
            Approval steps pause the durable run until an operator continues it from the run detail page.
          </p>
        </div>
      )}

      {(step.type === "wait_state" || step.type === "delay") && (
        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-delay`} className="text-sm font-medium">Wait timeout (seconds)</label>
          <Input
            id={`${idPrefix}-delay`}
            aria-describedby={`${idPrefix}-delay-description`}
            type="number"
            min="0"
            value={(step.config?.delay as number) || 0}
            onChange={(e) =>
              onChange({
                ...step,
                config: { ...step.config, delay: parseInt(e.target.value) || 0 },
              })
            }
          />
          <p id={`${idPrefix}-delay-description`} className="text-xs text-muted-foreground">
            Wait for the configured Jules state or stop waiting after this timeout.
          </p>
        </div>
      )}

      {(step.type === "notify" || step.type === "notification") && (
        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-message`} className="text-sm font-medium">Notification Message</label>
          <Textarea
            id={`${idPrefix}-message`}
            aria-describedby={`${idPrefix}-message-description`}
            placeholder="What should the notification say?"
            value={(step.config?.message as string) || ""}
            onChange={(e) =>
              onChange({
                ...step,
                config: { ...step.config, message: e.target.value },
              })
            }
          />
          <p id={`${idPrefix}-message-description`} className="text-xs text-muted-foreground">
            This message will appear as a toast notification when the step executes
          </p>
        </div>
      )}

      {validationError && (
        <p role="alert" aria-live="assertive" className="text-sm text-destructive">{validationError}</p>
      )}

      <div className="grid gap-3 rounded-xl border bg-muted/20 p-3 sm:grid-cols-[1fr_auto]">
        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-parallel-group`} className="text-sm font-medium">Parallel group</label>
          <Input
            id={`${idPrefix}-parallel-group`}
            placeholder="Optional group id"
            value={step.parallelGroupId || ""}
            onChange={(e) =>
              onChange({
                ...step,
                parallelGroupId: e.target.value || undefined,
              })
            }
          />
        </div>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(step.waitForAll)}
            onChange={(e) =>
              onChange({
                ...step,
                waitForAll: e.target.checked,
              })
            }
          />
          Wait for all
        </label>
      </div>

      <div className="flex gap-2 justify-end pt-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onSave}>Save Changes</Button>
      </div>
    </div>
  )
}
