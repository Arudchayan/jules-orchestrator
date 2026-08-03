"use client"

import { Plug } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"

import { SECRET_SCOPES } from "../integration-catalog"
import type { FormValue, IntegrationTypeDefinition } from "../types"

type ConnectIntegrationDialogProps = {
  open: boolean
  onDismiss: () => void
  selectedTypeInfo: IntegrationTypeDefinition | undefined
  integrationName: string
  onIntegrationNameChange: (value: string) => void
  formData: Record<string, FormValue>
  onFormDataChange: (updater: (prev: Record<string, FormValue>) => Record<string, FormValue>) => void
  revealedFields: Record<string, boolean>
  onToggleRevealField: (key: string) => void
  secretScopes: string[]
  onToggleSecretScope: (value: string) => void
  rotationReminderDays: string
  onRotationReminderDaysChange: (value: string) => void
  onCancel: () => void
  onConnect: () => void
  isConnectPending: boolean
  connectedIntegrationId?: string | null
  onTestConnection?: (id: string) => void
  isTestConnectionPending?: boolean
}

// eslint-disable-next-line complexity
export function ConnectIntegrationDialog({
  open,
  onDismiss,
  selectedTypeInfo,
  integrationName,
  onIntegrationNameChange,
  formData,
  onFormDataChange,
  revealedFields,
  onToggleRevealField,
  secretScopes,
  onToggleSecretScope,
  rotationReminderDays,
  onRotationReminderDaysChange,
  onCancel,
  onConnect,
  isConnectPending,
  connectedIntegrationId,
  onTestConnection,
  isTestConnectionPending = false,
}: ConnectIntegrationDialogProps) {
  const connectDisabled =
    !integrationName ||
    Boolean(connectedIntegrationId) ||
    isConnectPending ||
    selectedTypeInfo?.fields.some((f) => {
      if (!f.required) return false
      const value = formData[f.key]
      return typeof value === "string" ? !value.trim() : !value || value.length === 0
    })

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onDismiss()}>
      <DialogContent
        onCloseAutoFocus={(e) => {
          e.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle>Connect {selectedTypeInfo?.name || "Integration"}</DialogTitle>
          <DialogDescription>{selectedTypeInfo?.description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="integration-name">Name</Label>
            <Input
              id="integration-name"
              placeholder="Integration name..."
              value={integrationName}
              onChange={(e) => onIntegrationNameChange(e.target.value)}
            />
          </div>

          {selectedTypeInfo?.webhookUrl && (
            <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
              <Label htmlFor="integration-webhook-url">Webhook URL</Label>
              <Input
                id="integration-webhook-url"
                readOnly
                value={selectedTypeInfo.webhookUrl}
                aria-describedby="integration-webhook-url-help"
              />
              <p id="integration-webhook-url-help" className="text-xs text-muted-foreground">
                Configure this endpoint in {selectedTypeInfo.name} to send signed events to Jules.
              </p>
            </div>
          )}

          {selectedTypeInfo?.fields.map((field) => (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={`config-${field.key}`}>
                {field.label}
                {field.required && <span className="text-destructive ml-1">*</span>}
              </Label>
              {field.type === "password" ? (
                <div className="flex gap-2">
                  <Input
                    id={`config-${field.key}`}
                    aria-describedby={`config-${field.key}-help config-desc-${field.key}`}
                    type={revealedFields[field.key] ? "text" : "password"}
                    placeholder={field.label}
                    value={(formData[field.key] as string) || ""}
                    onChange={(e) =>
                      onFormDataChange((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                  />
                  <Button type="button" variant="outline" onClick={() => onToggleRevealField(field.key)}>
                    {revealedFields[field.key] ? "Hide" : "Show"}
                  </Button>
                </div>
              ) : (
                <Input
                  id={`config-${field.key}`}
                  type={field.type}
                  placeholder={field.label}
                  value={(formData[field.key] as string) || ""}
                  onChange={(e) =>
                    onFormDataChange((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                />
              )}
              {field.type === "password" && (
                <p id={`config-${field.key}-help`} className="text-xs text-muted-foreground">
                  Stored securely. Only masked previews are shown after save.
                </p>
              )}
            </div>
          ))}

          {selectedTypeInfo?.fields.some((field) => field.type === "password") && (
            <div className="space-y-4 rounded-lg border bg-muted/40 p-4">
              <div className="space-y-1">
                <h4 className="text-sm font-medium">Secret scopes</h4>
                <p className="text-xs text-muted-foreground">
                  Limit how each integration can use stored secrets.
                </p>
              </div>
              <div className="space-y-3">
                {SECRET_SCOPES.map((scope) => (
                  <div key={scope.value} className="flex items-start justify-between gap-4">
                    <div>
                      <p id={`secret-scope-label-${scope.value}`} className="text-sm font-medium">
                        {scope.label}
                      </p>
                      <p id={`secret-scope-desc-${scope.value}`} className="text-xs text-muted-foreground">
                        {scope.description}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={secretScopes.includes(scope.value) ? "default" : "outline"}
                      aria-pressed={secretScopes.includes(scope.value)}
                      aria-labelledby={`secret-scope-label-${scope.value}`}
                      aria-describedby={`secret-scope-desc-${scope.value}`}
                      onClick={() => onToggleSecretScope(scope.value)}
                    >
                      {secretScopes.includes(scope.value) ? "Enabled" : "Enable"}
                    </Button>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <Label htmlFor="rotation-reminder">Rotation reminder (days)</Label>
                <Input
                  id="rotation-reminder"
                  type="number"
                  min="7"
                  max="365"
                  value={rotationReminderDays}
                  aria-describedby="rotation-reminder-desc"
                  onChange={(e) => onRotationReminderDaysChange(e.target.value)}
                />
                <p id="rotation-reminder-desc" className="text-xs text-muted-foreground">
                  We&apos;ll remind you to rotate secrets on this cadence.
                </p>
              </div>
            </div>
          )}

        </div>
        <DialogFooter>
          {connectedIntegrationId && onTestConnection ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => onTestConnection(connectedIntegrationId)}
              disabled={isTestConnectionPending}
            >
              {isTestConnectionPending ? "Testing..." : "Test connection"}
            </Button>
          ) : null}
          <Button variant="outline" onClick={onCancel}>
            {connectedIntegrationId ? "Close" : "Cancel"}
          </Button>
          <Button onClick={onConnect} disabled={connectDisabled}>
            {isConnectPending ? <Spinner className="mr-2 h-4 w-4" /> : <Plug className="mr-2 h-4 w-4" />}
            Connect
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
