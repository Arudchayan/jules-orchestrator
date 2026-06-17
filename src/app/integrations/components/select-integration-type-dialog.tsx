"use client"

import { Search } from "lucide-react"
import { useMemo, useState } from "react"

import { Input } from "@/components/ui/input"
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
  const [query, setQuery] = useState("")
  const filteredTypes = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return INTEGRATION_TYPES
    return INTEGRATION_TYPES.filter((type) =>
      (type.name + " " + type.description + " " + type.category.replace(/_/g, " "))
        .toLowerCase()
        .includes(normalized)
    )
  }, [query])

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onDismiss()}>
      <DialogContent
        className="max-w-xl"
        onCloseAutoFocus={(e) => {
          e.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle>Select Integration</DialogTitle>
          <DialogDescription>Choose a service to connect.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            autoFocus
            placeholder="Search by service, category, or purpose..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="pl-9"
          />
        </div>
        <div className="grid max-h-[60vh] grid-cols-1 gap-2 overflow-y-auto p-1">
          {filteredTypes.map((type) => {
            const IconComponent = getIntegrationIcon(type.type)
            return (
              <button
                key={type.type}
                type="button"
                onClick={() => {
                  onSelectType(type.type, type.name)
                }}
                className="flex items-start gap-3 rounded-lg border p-3 text-left transition-all hover:bg-muted/50"
              >
                <IconComponent className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{type.name}</p>
                  <p className="text-xs text-muted-foreground">{type.description}</p>
                  <p className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">
                    {type.category.replace(/_/g, " ")}
                  </p>
                </div>
              </button>
            )
          })}
          {filteredTypes.length === 0 && (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No matching integrations.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
