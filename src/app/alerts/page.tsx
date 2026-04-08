"use client"

import { useMemo, useRef, useState, type ChangeEvent, type MouseEvent } from "react"
import { toast } from "sonner"
import { exportAlertRule, importAlertRule, duplicateAlertRule } from "@/lib/data-management"
import { PageHeader } from "@/components/page-header"
import {
  type AlertRule,
  type AlertCondition,
  type AlertEscalationStep,
  useAppStore,
} from "@/lib/store"
import { createCondition } from "./alerts-constants"
import { AlertsEmptyState, AlertsNoMatchingRules } from "./alerts-empty-states"
import { AlertsHeaderActions } from "./alerts-header-actions"
import { AlertsSearchBar } from "./alerts-search-bar"
import type { SearchableAlertRule } from "./alerts-types"
import { AlertRuleList } from "./alert-rule-list"
import { toggleChannel } from "./alerts-utils"

export default function AlertsPage() {
  const { alertRules, addAlertRule, updateAlertRule, removeAlertRule } = useAppStore()
  const [searchQuery, setSearchQuery] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const result = importAlertRule(text)

      if (result.success) {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      console.error(error)
      toast.error("Failed to read alert rule file")
    } finally {
      if (e.target) e.target.value = ""
    }
  }

  const handleExport = (rule: AlertRule) => {
    exportAlertRule(rule)
  }

  const handleDuplicate = (rule: AlertRule, e: MouseEvent) => {
    e.stopPropagation()
    const result = duplicateAlertRule(rule)
    if (result.success) {
      toast.success(result.message)
    } else {
      toast.error(result.message)
    }
  }

  const searchableAlertRules: SearchableAlertRule[] = useMemo(() => {
    return alertRules.map((rule) => ({
      ...rule,
      _searchIndex: (rule.name + " " + (rule.message || "")).toLowerCase(),
    }))
  }, [alertRules])

  const filteredAlertRules = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableAlertRules.filter((rule) => {
      return rule._searchIndex.includes(query)
    })
  }, [searchableAlertRules, searchQuery])

  const handleAddRule = () => {
    const now = new Date().toISOString()
    const newRule: AlertRule = {
      id: crypto.randomUUID(),
      name: "New alert rule",
      enabled: true,
      conditions: [createCondition()],
      channels: ["slack"],
      message: "Heads up: an alert matched this rule.",
      escalations: [],
      createdAt: now,
      updatedAt: now,
    }
    addAlertRule(newRule)
  }

  const updateRule = (id: string, updates: Partial<AlertRule>) => {
    updateAlertRule(id, { ...updates, updatedAt: new Date().toISOString() })
  }

  const updateCondition = (rule: AlertRule, conditionId: string, updates: Partial<AlertCondition>) => {
    const conditions = rule.conditions.map((condition) =>
      condition.id === conditionId ? { ...condition, ...updates } : condition
    )
    updateRule(rule.id, { conditions })
  }

  const removeCondition = (rule: AlertRule, conditionId: string) => {
    const conditions = rule.conditions.filter((condition) => condition.id !== conditionId)
    updateRule(rule.id, { conditions: conditions.length > 0 ? conditions : [createCondition()] })
  }

  const addCondition = (rule: AlertRule) => {
    updateRule(rule.id, {
      conditions: [...rule.conditions, createCondition({ field: "source", value: "" })],
    })
  }

  const updateEscalation = (
    rule: AlertRule,
    escalationId: string,
    updates: Partial<AlertEscalationStep>
  ) => {
    const escalations = rule.escalations.map((step) =>
      step.id === escalationId ? { ...step, ...updates } : step
    )
    updateRule(rule.id, { escalations })
  }

  const removeEscalation = (rule: AlertRule, escalationId: string) => {
    updateRule(rule.id, {
      escalations: rule.escalations.filter((step) => step.id !== escalationId),
    })
  }

  const addEscalation = (rule: AlertRule) => {
    updateRule(rule.id, {
      escalations: [
        ...rule.escalations,
        {
          id: crypto.randomUUID(),
          delayMinutes: 15,
          channels: ["pagerduty"],
          message: "Escalation: no acknowledgment yet.",
        },
      ],
    })
  }

  const cardCallbacks = {
    updateRule,
    updateCondition,
    removeCondition,
    addCondition,
    updateEscalation,
    removeEscalation,
    addEscalation,
    toggleChannel,
    onExport: handleExport,
    onDuplicate: handleDuplicate,
    onRemoveRule: removeAlertRule,
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader title="Alert rules" description="Route and escalate notifications.">
        <AlertsHeaderActions
          fileInputRef={fileInputRef}
          onImportClick={handleImportClick}
          onFileChange={handleFileChange}
          onNewRule={handleAddRule}
        />
      </PageHeader>

      {alertRules.length > 0 && (
        <AlertsSearchBar searchQuery={searchQuery} onSearchQueryChange={setSearchQuery} />
      )}

      {alertRules.length === 0 ? (
        <AlertsEmptyState onCreateRule={handleAddRule} />
      ) : (
        <>
          {filteredAlertRules.length === 0 ? (
            <AlertsNoMatchingRules searchQuery={searchQuery} />
          ) : (
            <AlertRuleList rules={filteredAlertRules} {...cardCallbacks} />
          )}
        </>
      )}
    </div>
  )
}
