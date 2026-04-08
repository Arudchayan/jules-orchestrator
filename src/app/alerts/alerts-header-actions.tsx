import { Plus, Upload } from "lucide-react"
import type { ChangeEvent, RefObject } from "react"
import { Button } from "@/components/ui/button"

type AlertsHeaderActionsProps = {
  fileInputRef: RefObject<HTMLInputElement | null>
  onImportClick: () => void
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void
  onNewRule: () => void
}

export function AlertsHeaderActions({
  fileInputRef,
  onImportClick,
  onFileChange,
  onNewRule,
}: AlertsHeaderActionsProps) {
  return (
    <div className="flex gap-2">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept=".json"
        onChange={onFileChange}
      />
      <Button variant="outline" onClick={onImportClick}>
        <Upload className="mr-2 h-4 w-4" />
        Import
      </Button>
      <Button onClick={onNewRule}>
        <Plus className="mr-2 h-4 w-4" />
        New rule
      </Button>
    </div>
  )
}
