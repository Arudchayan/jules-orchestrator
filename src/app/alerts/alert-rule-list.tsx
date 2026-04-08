import type { AlertRule } from "@/lib/store"
import type { AlertRuleCardCallbacks } from "./alerts-types"
import { AlertRuleListItem } from "./alert-rule-list-item"

type AlertRuleListProps = {
  rules: AlertRule[]
} & AlertRuleCardCallbacks

export function AlertRuleList({ rules, ...callbacks }: AlertRuleListProps) {
  return (
    <div className="space-y-6">
      {rules.map((rule) => (
        <AlertRuleListItem key={rule.id} rule={rule} {...callbacks} />
      ))}
    </div>
  )
}
