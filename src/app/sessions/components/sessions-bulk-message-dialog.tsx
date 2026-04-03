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

type SessionsBulkMessageDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  waitingForFeedbackCount: number
  bulkMessage: string
  onBulkMessageChange: (value: string) => void
  trimmedBulkMessage: string
  isPending: boolean
  onSubmit: () => void
}

export function SessionsBulkMessageDialog({
  open,
  onOpenChange,
  waitingForFeedbackCount,
  bulkMessage,
  onBulkMessageChange,
  trimmedBulkMessage,
  isPending,
  onSubmit,
}: SessionsBulkMessageDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Message waiting sessions</DialogTitle>
          <DialogDescription>
            Send one message to all {waitingForFeedbackCount} loaded session{waitingForFeedbackCount === 1 ? "" : "s"} awaiting user feedback.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <label htmlFor="bulk-session-message" className="text-sm font-medium text-foreground">
            Message
          </label>
          <textarea
            id="bulk-session-message"
            value={bulkMessage}
            onChange={(event) => onBulkMessageChange(event.target.value)}
            placeholder="Tell Jules what to send to each waiting session"
            className="flex min-h-28 w-full rounded-2xl border border-border/80 bg-background/85 px-3 py-2 text-sm shadow-sm shadow-black/5 transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isPending}
          />
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={!trimmedBulkMessage || isPending}
          >
            {isPending ? <Spinner className="mr-2 h-4 w-4" /> : null}
            Send message
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
