import { Download, Plus, RefreshCw, Upload } from "lucide-react"
import type { ChangeEvent, RefObject } from "react"

import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type IncidentsPageActionsProps = {
  fileInputRef: RefObject<HTMLInputElement | null>
  onRefresh: () => void
  onImportClick: () => void
  onExportSelected: () => void
  exportDisabled: boolean
  onNewIncident: () => void
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void
}

export function IncidentsPageActions({
  fileInputRef,
  onRefresh,
  onImportClick,
  onExportSelected,
  exportDisabled,
  onNewIncident,
  onFileChange,
}: IncidentsPageActionsProps) {
  return (
    <PageHeader title="Incident Timeline" description="Per-incident events; import/export from the menu.">
      <div className="flex gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              Manage
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onRefresh}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onImportClick}>
              <Upload className="mr-2 h-4 w-4" />
              Import Incident
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExportSelected} disabled={exportDisabled}>
              <Download className="mr-2 h-4 w-4" />
              Export Selected
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button size="sm" onClick={onNewIncident}>
          <Plus className="mr-2 h-4 w-4" />
          New Incident
        </Button>
      </div>
      <input
        type="file"
        accept=".json"
        ref={fileInputRef}
        style={{ display: "none" }}
        onChange={onFileChange}
      />
    </PageHeader>
  )
}
