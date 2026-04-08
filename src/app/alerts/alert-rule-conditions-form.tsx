import { Plus, Trash2 } from "lucide-react"
import type { AlertCondition, AlertRule } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CONDITION_FIELDS, CONDITION_OPERATORS } from "./alerts-constants"
import type { AlertRuleCardCallbacks } from "./alerts-types"

type AlertRuleConditionsFormProps = Pick<
  AlertRuleCardCallbacks,
  "updateCondition" | "removeCondition" | "addCondition"
> & {
  rule: AlertRule
}

export function AlertRuleConditionsForm({
  rule,
  updateCondition,
  removeCondition,
  addCondition,
}: AlertRuleConditionsFormProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">If</h3>
        <Button variant="outline" size="sm" onClick={() => addCondition(rule)}>
          <Plus className="mr-2 h-3 w-3" />
          Add condition
        </Button>
      </div>
      <div className="space-y-3">
        {rule.conditions.map((condition) => (
          <div
            key={condition.id}
            className="grid gap-2 rounded-lg border bg-muted/30 p-2 md:grid-cols-[1.2fr_1fr_1.5fr_auto] md:gap-3 md:p-3"
          >
            <Select
              value={condition.field}
              onValueChange={(value) => updateCondition(rule, condition.id, { field: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Field" />
              </SelectTrigger>
              <SelectContent>
                {CONDITION_FIELDS.map((field) => (
                  <SelectItem key={field.value} value={field.value}>
                    {field.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={condition.operator}
              onValueChange={(value) =>
                updateCondition(rule, condition.id, {
                  operator: value as AlertCondition["operator"],
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Operator" />
              </SelectTrigger>
              <SelectContent>
                {CONDITION_OPERATORS.map((operator) => (
                  <SelectItem key={operator.value} value={operator.value}>
                    {operator.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              placeholder="Value"
              value={condition.value}
              onChange={(e) => updateCondition(rule, condition.id, { value: e.target.value })}
            />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => removeCondition(rule, condition.id)}
              aria-label="Remove condition"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}
