import type { AlertRule } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { CHANNEL_OPTIONS } from "./alerts-constants"
import type { AlertRuleCardCallbacks } from "./alerts-types"

type AlertRuleNotifyFormProps = Pick<AlertRuleCardCallbacks, "updateRule" | "toggleChannel"> & {
  rule: AlertRule
}

export function AlertRuleNotifyForm({ rule, updateRule, toggleChannel }: AlertRuleNotifyFormProps) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Then</h3>
      <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 md:gap-4 md:p-4">
        <div className="space-y-2">
          <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Message
          </label>
          <Textarea
            value={rule.message ?? ""}
            onChange={(e) => updateRule(rule.id, { message: e.target.value })}
            placeholder="Write the alert notification message..."
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Route to channels
          </label>
          <div className="flex flex-wrap gap-2">
            {CHANNEL_OPTIONS.map((channel) => {
              const isActive = rule.channels.includes(channel.value)
              return (
                <Button
                  key={channel.value}
                  type="button"
                  variant={isActive ? "default" : "outline"}
                  size="sm"
                  onClick={() =>
                    updateRule(rule.id, {
                      channels: toggleChannel(rule.channels, channel.value),
                    })
                  }
                >
                  {channel.label}
                </Button>
              )
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            Multi-channel fanout keeps teams in sync across chat, email, and paging.
          </p>
        </div>
      </div>
    </div>
  )
}
