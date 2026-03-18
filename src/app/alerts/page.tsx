"use client"

import { AlertCircle, Plus, Trash2, Search, Download, CopyPlus, Upload } from "lucide-react"
import { useMemo, useState, useRef } from "react"
import { toast } from "sonner"
import { exportAlertRule, importAlertRule, duplicateAlertRule } from "@/lib/data-management"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  type AlertCondition,
  type AlertEscalationStep,
  type AlertRule,
  useAppStore,
} from "@/lib/store"

type SearchableAlertRule = AlertRule & { _searchIndex: string }
import { duplicateAlertRule, exportAlertRule, importAlertRule } from "@/lib/data-management"

// Optimization: Shared formatters to prevent parsing locale on render
const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric'
})

const CONDITION_FIELDS = [
  { value: "severity", label: "Severity" },
  { value: "source", label: "Source" },
  { value: "service", label: "Service" },
  { value: "environment", label: "Environment" },
  { value: "tag", label: "Tag" },
]

const CONDITION_OPERATORS = [
  { value: "equals", label: "Equals" },
  { value: "not_equals", label: "Not equals" },
  { value: "contains", label: "Contains" },
  { value: "greater_than", label: "Greater than" },
  { value: "less_than", label: "Less than" },
]

const CHANNEL_OPTIONS = [
  { value: "slack", label: "Slack" },
  { value: "email", label: "Email" },
  { value: "teams", label: "Teams" },
  { value: "discord", label: "Discord" },
  { value: "pagerduty", label: "PagerDuty" },
  { value: "webhook", label: "Webhook" },
]

const createCondition = (overrides: Partial<AlertCondition> = {}): AlertCondition => ({
  id: crypto.randomUUID(),
  field: "severity",
  operator: "equals",
  value: "high",
  ...overrides,
})

export default function AlertsPage() {
  const { alertRules, addAlertRule, updateAlertRule, removeAlertRule } = useAppStore()
  const [searchQuery, setSearchQuery] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      // Reset input
      if (e.target) e.target.value = ""
    }
  }

  const handleExport = (rule: AlertRule) => {
    exportAlertRule(rule)
  }

  const handleDuplicate = (rule: AlertRule, e: React.MouseEvent) => {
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

  const [searchQuery, setSearchQuery] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const searchableAlertRules = useMemo(() => {
    return alertRules.map((rule) => ({
      ...rule,
      _searchIndex: (rule.name + " " + (rule.message || "")).toLowerCase()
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

  const toggleChannel = (channels: string[], channel: string) => {
    if (channels.includes(channel)) {
      return channels.filter((item) => item !== channel)
    }
    return [...channels, channel]
  }

  const updateCondition = (rule: AlertRule, conditionId: string, updates: Partial<AlertCondition>) => {
    const conditions = rule.conditions.map((condition) =>
      condition.id === conditionId ? { ...condition, ...updates } : condition
    )
    updateRule(rule.id, { conditions })
  }


  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleDuplicate = (rule: AlertRule, e: React.MouseEvent) => {
    e.stopPropagation()
    const result = duplicateAlertRule(rule)
    if (result.success) {
      toast.success(result.message)
    } else {
      toast.error(result.message)
    }
  }

  const removeCondition = (rule: AlertRule, conditionId: string) => {
    const conditions = rule.conditions.filter((condition) => condition.id !== conditionId)
    updateRule(rule.id, { conditions: conditions.length > 0 ? conditions : [createCondition()] })
  }

  const addCondition = (rule: AlertRule) => {
    updateRule(rule.id, {
      conditions: [
        ...rule.conditions,
        createCondition({ field: "source", value: "" }),
      ],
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

  return (
    <div className="flex flex-col gap-6 p-0">
      <PageHeader
        title="Alert Rules"
        description="Build if/then rules to route alerts, fan out across channels, and escalate when needed."
      >

        <div className="flex gap-2">
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept=".json"
            onChange={handleFileChange}
          />
          <Button variant="outline" onClick={handleImportClick}>
            <Upload className="mr-2 h-4 w-4" />
            Import
          </Button>
          <Button onClick={handleAddRule}>
            <Plus className="mr-2 h-4 w-4" />
            New rule
          </Button>
        </div>

      </PageHeader>


      {alertRules.length > 0 && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search alert rules..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 w-full md:w-[300px]"
            />
          </div>
        </div>
      )}

      {alertRules.length === 0 ? (
        <EmptyState
          icon={AlertCircle}
          title="No alert rules yet"
          description="Create an alert rule to route and escalate notifications when issues appear."
          action={
            <Button onClick={handleAddRule}>
              <Plus className="mr-2 h-4 w-4" />
              Create rule
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {filteredAlertRules.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No alert rules found matching "{searchQuery}"
            </div>
          ) : (
          filteredAlertRules.map((rule) => (
            <Card key={rule.id} className="group">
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

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-muted-foreground hover:text-foreground"
                      aria-label={`Export alert rule ${rule.name}`}
                      onClick={() => handleExport(rule)}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-muted-foreground hover:text-primary"
                      aria-label={`Duplicate alert rule ${rule.name}`}
                      onClick={(e) => handleDuplicate(rule, e)}
                    >
                      <CopyPlus className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      aria-label="Remove rule"
                      onClick={() => removeAlertRule(rule.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Updated {dateTimeFormatter.format(new Date(rule.updatedAt))}
                </p>
              </CardHeader>

              <CardContent className="space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      If
                    </h3>
                    <Button variant="outline" size="sm" onClick={() => addCondition(rule)}>
                      <Plus className="mr-2 h-3 w-3" />
                      Add condition
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {rule.conditions.map((condition) => (
                      <div
                        key={condition.id}
                        className="grid gap-2 md:gap-3 rounded-lg border bg-muted/30 p-2 md:p-3 md:grid-cols-[1.2fr_1fr_1.5fr_auto]"
                      >
                        <Select
                          value={condition.field}
                          onValueChange={(value) =>
                            updateCondition(rule, condition.id, { field: value })
                          }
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
                          onChange={(e) =>
                            updateCondition(rule, condition.id, { value: e.target.value })
                          }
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

                <div className="space-y-3">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Then
                  </h3>
                    <div className="grid gap-3 md:gap-4 rounded-lg border bg-muted/30 p-3 md:p-4">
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
                      Add escalation steps to re-notify or page additional teams if no one
                      acknowledges the alert.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {rule.escalations.map((step) => (
                        <div
                          key={step.id}
                          className="grid gap-2 md:gap-3 rounded-lg border bg-muted/30 p-3 md:p-4 lg:grid-cols-[150px_1fr_auto]"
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
              </CardContent>
            </Card>
          ))
          )}
        </div>
      )}
    </div>
  )
}
