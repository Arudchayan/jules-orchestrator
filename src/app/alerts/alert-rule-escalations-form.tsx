import { Plus, Trash2 } from "lucide-react"
import type { AlertRule } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { CHANNEL_OPTIONS } from "./alerts-constants"
import type { AlertRuleCardCallbacks } from "./alerts-types"

type AlertRuleEscalationsFormProps = Pick<
  AlertRuleCardCallbacks,
  "updateEscalation" | "removeEscalation" | "addEscalation" | "toggleChannel"
> & {
  rule: AlertRule
}

export function AlertRuleEscalationsForm({
  rule,
  updateEscalation,
  removeEscalation,
  addEscalation,
  toggleChannel,
}: AlertRuleEscalationsFormProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Escalation path
        </h3>
        <Button variant="outline" size="sm" onClick={() => addEscalation(rule)}>
          <Plus className="mr-2 h-3 w-3" />
          Add escalation
        </Button>
      </div>
      {rule.escalations.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Add escalation steps to re-notify or page additional teams if no one acknowledges the
          alert.
        </p>
      ) : (
        <div className="space-y-3">
          {rule.escalations.map((step) => (
            <div
              key={step.id}
              className="grid gap-2 rounded-lg border bg-muted/30 p-3 md:gap-3 md:p-4 lg:grid-cols-[150px_1fr_auto]"
            >
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Delay (min)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={step.delayMinutes}
                  onChange={(e) =>
                    updateEscalation(rule, step.id, {
                      delayMinutes: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div className="space-y-3">
                <div className="space-y-2">
                  <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Escalate to
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CHANNEL_OPTIONS.map((channel) => {
                      const isActive = step.channels.includes(channel.value)
                      return (
                        <Button
                          key={channel.value}
                          type="button"
                          variant={isActive ? "default" : "outline"}
                          size="sm"
                          onClick={() =>
                            updateEscalation(rule, step.id, {
                              channels: toggleChannel(step.channels, channel.value),
                            })
                          }
                        >
                          {channel.label}
                        </Button>
                      )
                    })}
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Escalation message
                  </label>
                  <Textarea
                    value={step.message ?? ""}
                    onChange={(e) =>
                      updateEscalation(rule, step.id, {
                        message: e.target.value,
                      })
                    }
                    placeholder="Escalation message..."
                  />
                </div>
              </div>
              <div className="flex items-start justify-end">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeEscalation(rule, step.id)}
                  aria-label="Remove escalation"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
