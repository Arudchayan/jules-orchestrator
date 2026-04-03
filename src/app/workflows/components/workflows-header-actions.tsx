"use client"

import type { ChangeEvent, RefObject } from "react"
import { Plus, Upload } from "lucide-react"

import { Button } from "@/components/ui/button"

type WorkflowsHeaderActionsProps = {
  fileInputRef: RefObject<HTMLInputElement | null>
  onImportClick: () => void
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void
  onNewWorkflow: () => void
}

export function WorkflowsHeaderActions({
  fileInputRef,
  onImportClick,
  onFileChange,
  onNewWorkflow,
}: WorkflowsHeaderActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept=".json"
        onChange={onFileChange}
      />
      <Button variant="outline" size="sm" className="rounded-xl" onClick={onImportClick}>
        <Upload className="mr-2 h-4 w-4" />
        Import
      </Button>
      <Button size="sm" className="rounded-xl" onClick={onNewWorkflow}>
        <Plus className="mr-2 h-4 w-4" />
        New Workflow
      </Button>
    </div>
  )
}
