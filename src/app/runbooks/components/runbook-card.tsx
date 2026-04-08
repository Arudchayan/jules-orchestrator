"use client"

import { AlertTriangle, CalendarClock, CopyPlus, Download, Trash2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Runbook } from "@/lib/store"

import { SEVERITY_STYLES } from "../runbooks-constants"
import type { AlertOption } from "../runbooks-types"

type RunbookCardProps = {
  runbook: Runbook
  alertMap: Map<string, AlertOption>
  scheduleMap: Map<string, string>
  onDuplicate: (runbook: Runbook, e: React.MouseEvent) => void
  onExport: (runbook: Runbook) => void
  onRequestDelete: (runbook: Runbook) => void
}

export function RunbookCard({
  runbook,
  alertMap,
  scheduleMap,
  onDuplicate,
  onExport,
  onRequestDelete,
}: RunbookCardProps) {
  return (
    <Card className="group">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="text-lg">{runbook.name}</CardTitle>
          {runbook.description && (
            <p className="text-sm text-muted-foreground mt-1">{runbook.description}</p>
          )}
        </div>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            size="icon"
            variant="ghost"
            className="text-muted-foreground hover:text-foreground"
            aria-label={`Export runbook ${runbook.name}`}
            onClick={() => onExport(runbook)}
          >
            <Download className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="text-muted-foreground hover:text-primary"
            aria-label={`Duplicate runbook ${runbook.name}`}
            onClick={(e) => onDuplicate(runbook, e)}
          >
            <CopyPlus className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="text-muted-foreground hover:text-destructive"
            aria-label={`Delete runbook ${runbook.name}`}
            onClick={() => onRequestDelete(runbook)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold mb-2">Steps</h3>
          <ol className="list-decimal pl-5 space-y-2 text-sm text-muted-foreground">
            {runbook.steps.map((step) => (
              <li key={step.id}>
                <span className="font-medium text-foreground">{step.title}</span>
                {step.detail && <p className="text-xs text-muted-foreground">{step.detail}</p>}
              </li>
            ))}
          </ol>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold mb-2">
              <AlertTriangle className="h-4 w-4 text-accent" />
              Alert triggers
            </div>
            {runbook.alertIds.length === 0 ? (
              <p className="text-xs text-muted-foreground">No alerts linked.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {runbook.alertIds.map((alertId) => {
                  const alert = alertMap.get(alertId)
                  if (!alert) return null
                  return (
                    <Badge key={alertId} variant="outline" className={SEVERITY_STYLES[alert.severity]}>
                      {alert.name}
                    </Badge>
                  )
                })}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2 text-sm font-semibold mb-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              Schedule triggers
            </div>
            {runbook.scheduleIds.length === 0 ? (
              <p className="text-xs text-muted-foreground">No schedules linked.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {runbook.scheduleIds.map((scheduleId) => (
                  <Badge key={scheduleId} variant="secondary">
                    {scheduleMap.get(scheduleId) ?? "Unknown schedule"}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
