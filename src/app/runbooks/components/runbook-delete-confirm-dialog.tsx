"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type RunbookDeleteConfirmDialogProps = {
  open: boolean
  runbookName: string
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function RunbookDeleteConfirmDialog({
  open,
  runbookName,
  onOpenChange,
  onConfirm,
}: RunbookDeleteConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete runbook</DialogTitle>
          <DialogDescription>
            Delete &quot;{runbookName}&quot;? This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm}>
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
