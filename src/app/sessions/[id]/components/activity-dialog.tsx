"use client"

import { type Activity } from "@/lib/jules-api"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"

import { ActivityDetail } from "./activity-detail"

interface ActivityDialogProps {
  selectedActivityId: string | null
  onClose: () => void
  activityDetail: Activity | undefined
  activityLoading: boolean
}

export function ActivityDialog({
  selectedActivityId,
  onClose,
  activityDetail,
  activityLoading,
}: ActivityDialogProps) {
  return (
    <Dialog open={!!selectedActivityId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Activity Analysis</DialogTitle>
          <DialogDescription className="sr-only">Activity Analysis Details</DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-auto">
          {activityLoading ? (
            <div className="space-y-3 py-8" aria-busy="true" aria-label="Loading activity">
              <Skeleton className="h-5 w-[75%]" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-32 w-full rounded-lg" />
            </div>
          ) : activityDetail ? (
            <ActivityDetail activity={activityDetail} />
          ) : (
            <div className="py-20 text-center text-muted-foreground">
              <p className="text-sm">Information payload missing or unavailable.</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
