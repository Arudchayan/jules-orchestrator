"use client"
/* eslint-disable react-hooks/static-components */

import { Check, PlugZap, Trash2, X } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

import { useMemo } from "react"
import { getIntegrationIcon, INTEGRATION_TYPES_MAP } from "../integration-catalog"
import type { Integration } from "../types"

const dateFormatter = new Intl.DateTimeFormat()

type ActiveIntegrationCardProps = {
  integration: Integration & { _searchIndex?: string }
  onToggleActive: (id: string, isActive: boolean) => void
  onRequestDelete: (integration: Integration) => void
  onTestConnection: (id: string) => void
  isTestingConnection?: boolean
}

// eslint-disable-next-line complexity
export function ActiveIntegrationCard({
  integration,
  onToggleActive,
  onRequestDelete,
  onTestConnection,
  isTestingConnection = false,
}: ActiveIntegrationCardProps) {
  const typeInfo = useMemo(() => {
    return INTEGRATION_TYPES_MAP.get(integration.type)
  }, [integration.type])

  const lastSyncLabel = integration.lastSyncAt
    ? dateFormatter.format(Date.parse(integration.lastSyncAt))
    : "Never"
  const IconComponent = getIntegrationIcon(integration.type)

  return (
    <Card className="card-hover-lift group border-border/70 bg-card-gradient shadow-token-sm">
      <CardContent className="p-5 space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary shadow-token-sm">
              <IconComponent className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-medium">{integration.name}</h3>
              <p className="text-xs text-muted-foreground">{typeInfo?.name || integration.type}</p>
            </div>
          </div>
          <Badge variant={integration.isActive ? "default" : "secondary"}>
            {integration.isActive ? "Active" : "Inactive"}
          </Badge>
        </div>

        <div className="rounded-xl border bg-muted/40 p-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <p className="ui-label-caps tracking-wide text-muted-foreground">Status</p>
              <div className="flex items-center gap-2 text-sm font-medium">
                <span
                  className={`status-dot h-2 w-2 ${integration.isActive ? "bg-success" : "bg-muted-foreground/50"}`}
                />
                {integration.isActive ? "Online" : "Paused"}
              </div>
            </div>
            <div className="space-y-1">
              <p className="ui-label-caps tracking-wide text-muted-foreground">Events</p>
              <p className="text-sm font-medium">{integration._count.events} total</p>
            </div>
            <div className="space-y-1">
              <p className="ui-label-caps tracking-wide text-muted-foreground">Last Sync</p>
              <p className="text-sm font-medium">{lastSyncLabel}</p>
            </div>
          </div>
        </div>

        {(Array.isArray(integration.config.secretScopes) ||
          typeof integration.config.rotationReminderDays === "number") && (
          <div className="mt-3 space-y-2 text-xs text-muted-foreground">
            {Array.isArray(integration.config.secretScopes) &&
              integration.config.secretScopes.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {(integration.config.secretScopes as string[]).map((scope) => (
                    <Badge key={scope} variant="secondary" className="text-[10px]">
                      {scope.replace(/_/g, " ")}
                    </Badge>
                  ))}
                </div>
              )}
            {typeof integration.config.rotationReminderDays === "number" && (
              <div>Rotate secrets every {integration.config.rotationReminderDays} days</div>
            )}
          </div>
        )}

        <div className="mt-4 flex gap-2 pt-4 border-t">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => onTestConnection(integration.id)}
            disabled={isTestingConnection}
          >
            <PlugZap className="mr-2 h-3 w-3" />
            {isTestingConnection ? "Testing..." : "Test connection"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            aria-pressed={integration.isActive}
            onClick={() => onToggleActive(integration.id, !integration.isActive)}
          >
            {integration.isActive ? <X className="mr-2 h-3 w-3" /> : <Check className="mr-2 h-3 w-3" />}
            {integration.isActive ? "Enabled" : "Disabled"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => onRequestDelete(integration)}
          >
            <Trash2 className="h-4 w-4" />
            <span className="sr-only">Delete {integration.name} integration</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
