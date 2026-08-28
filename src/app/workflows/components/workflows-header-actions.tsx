"use client"

import type { ChangeEvent, RefObject } from "react"
import { Download, Plus, Upload } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

type WorkflowsHeaderActionsProps = {
  fileInputRef: RefObject<HTMLInputElement | null>
  onImportClick: () => void
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void
  onNewWorkflow: () => void
  onExportAll: () => void
  hasWorkflows: boolean
}

export function WorkflowsHeaderActions({
  fileInputRef,
  onImportClick,
  onFileChange,
  onNewWorkflow,
  onExportAll,
  hasWorkflows,
}: WorkflowsHeaderActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept=".json,.yaml,.yml"
        onChange={onFileChange}
        aria-hidden="true"
        tabIndex={-1}
        role="presentation"
      />
      <Button variant="outline" size="sm" className="rounded-xl" onClick={onImportClick}>
        <Upload className="mr-2 h-4 w-4" />
        Import YAML
      </Button>
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex" tabIndex={!hasWorkflows ? 0 : undefined}>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                onClick={onExportAll}
                disabled={!hasWorkflows}
              >
                <Download className="mr-2 h-4 w-4" />
                Export YAML
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {hasWorkflows ? "Download all workflows as workflow YAML documents" : "Create a workflow before exporting"}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <Button size="sm" className="rounded-xl" onClick={onNewWorkflow}>
        <Plus className="mr-2 h-4 w-4" />
        New Workflow
      </Button>
    </div>
  )
}
