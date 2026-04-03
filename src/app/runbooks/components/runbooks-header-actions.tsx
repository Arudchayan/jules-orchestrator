"use client"

import { Plus, Upload } from "lucide-react"
import type { RefObject } from "react"

import { Button } from "@/components/ui/button"

type RunbooksHeaderActionsProps = {
  fileInputRef: RefObject<HTMLInputElement | null>
  isCreating: boolean
  onImportFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onImportClick: () => void
  onNewRunbook: () => void
}

export function RunbooksHeaderActions({
  fileInputRef,
  isCreating,
  onImportFileChange,
  onImportClick,
  onNewRunbook,
}: RunbooksHeaderActionsProps) {
  return (
    <div className="flex gap-2">
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept=".json"
        onChange={onImportFileChange}
      />
      <Button variant="outline" onClick={onImportClick}>
        <Upload className="mr-2 h-4 w-4" />
        Import
      </Button>
      <Button onClick={onNewRunbook} disabled={isCreating}>
        <Plus className="mr-2 h-4 w-4" />
        New Runbook
      </Button>
    </div>
  )
}
