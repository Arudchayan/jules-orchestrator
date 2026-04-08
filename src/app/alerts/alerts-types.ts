import type { MouseEvent } from "react"
import type { AlertCondition, AlertEscalationStep, AlertRule } from "@/lib/store"

export type SearchableAlertRule = AlertRule & { _searchIndex: string }

export type AlertRuleCardCallbacks = {
  updateRule: (id: string, updates: Partial<AlertRule>) => void
  updateCondition: (rule: AlertRule, conditionId: string, updates: Partial<AlertCondition>) => void
  removeCondition: (rule: AlertRule, conditionId: string) => void
  addCondition: (rule: AlertRule) => void
  updateEscalation: (
    rule: AlertRule,
    escalationId: string,
    updates: Partial<AlertEscalationStep>
  ) => void
  removeEscalation: (rule: AlertRule, escalationId: string) => void
  addEscalation: (rule: AlertRule) => void
  toggleChannel: (channels: string[], channel: string) => string[]
  onExport: (rule: AlertRule) => void
  onDuplicate: (rule: AlertRule, e: MouseEvent) => void
  onRemoveRule: (id: string) => void
}
