"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { getIntegrationIcon, INTEGRATION_TYPES } from "../integration-catalog"

type SelectIntegrationTypeDialogProps = {
  open: boolean
  onDismiss: () => void
  onSelectType: (type: string, defaultName: string) => void
}

export function SelectIntegrationTypeDialog({
  open,
  onDismiss,
  onSelectType,
}: SelectIntegrationTypeDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onDismiss()}>
      <DialogContent
        className="max-w-2xl"
        onCloseAutoFocus={(e) => {
          e.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle>Select Integration</DialogTitle>
          <DialogDescription>Choose a service to connect.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto p-1">
          {INTEGRATION_TYPES.map((type) => {
            const IconComponent = getIntegrationIcon(type.type)
            return (
              <button
                key={type.type}
                type="button"
                onClick={() => {
                  onSelectType(type.type, type.name)
                }}
                className="flex items-center gap-3 p-3 rounded-xl border hover:bg-muted/50 transition-all text-left"
              >
                <IconComponent className="h-6 w-6 text-muted-foreground" />
                <div>
                  <p className="font-medium">{type.name}</p>
                  <p className="text-xs text-muted-foreground">{type.category}</p>
                </div>
              </button>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
