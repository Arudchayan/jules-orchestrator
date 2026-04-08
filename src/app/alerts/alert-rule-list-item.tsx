import type { AlertRule } from "@/lib/store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { dateTimeFormatter } from "./alerts-constants"
import type { AlertRuleCardCallbacks } from "./alerts-types"
import { AlertRuleConditionsForm } from "./alert-rule-conditions-form"
import { AlertRuleEscalationsForm } from "./alert-rule-escalations-form"
import { AlertRuleHeaderActions } from "./alert-rule-header-actions"
import { AlertRuleNotifyForm } from "./alert-rule-notify-form"

type AlertRuleListItemProps = {
  rule: AlertRule
} & AlertRuleCardCallbacks

export function AlertRuleListItem({
  rule,
  updateRule,
  updateCondition,
  removeCondition,
  addCondition,
  updateEscalation,
  removeEscalation,
  addEscalation,
  toggleChannel,
  onExport,
  onDuplicate,
  onRemoveRule,
}: AlertRuleListItemProps) {
  return (
    <Card className="group">
      <CardHeader className="gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 space-y-2">
            <CardTitle className="text-base">Alert rule</CardTitle>
            <Input
              value={rule.name}
              onChange={(e) => updateRule(rule.id, { name: e.target.value })}
            />
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={rule.enabled}
                onChange={(e) => updateRule(rule.id, { enabled: e.target.checked })}
              />
              Enabled
            </label>

            <AlertRuleHeaderActions
              rule={rule}
              onExport={onExport}
              onDuplicate={onDuplicate}
              onRemoveRule={onRemoveRule}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Updated {dateTimeFormatter.format(Date.parse(rule.updatedAt))}
        </p>
      </CardHeader>

      <CardContent className="space-y-6">
        <AlertRuleConditionsForm
          rule={rule}
          updateCondition={updateCondition}
          removeCondition={removeCondition}
          addCondition={addCondition}
        />
        <AlertRuleNotifyForm rule={rule} updateRule={updateRule} toggleChannel={toggleChannel} />
        <AlertRuleEscalationsForm
          rule={rule}
          updateEscalation={updateEscalation}
          removeEscalation={removeEscalation}
          addEscalation={addEscalation}
          toggleChannel={toggleChannel}
        />
      </CardContent>
    </Card>
  )
}
