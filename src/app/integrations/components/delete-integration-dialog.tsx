"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

import type { Integration } from "../types"

type DeleteIntegrationDialogProps = {
  integration: Integration | null
  onOpenChange: (open: boolean) => void
  onCancel: () => void
  onConfirmDelete: () => void
  isPending: boolean
}

export function DeleteIntegrationDialog({
  integration,
  onOpenChange,
  onCancel,
  onConfirmDelete,
  isPending,
}: DeleteIntegrationDialogProps) {
  return (
    <Dialog open={!!integration} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Integration</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete <strong>{integration?.name}</strong>?
            This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirmDelete} disabled={isPending}>
            {isPending ? <Spinner className="mr-2 h-4 w-4" /> : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
