"use client"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"

type SessionsLoadMoreSectionProps = {
  visible: boolean
  isLoadingMore: boolean
  loadMoreError: string | null
  onLoadMore: () => void
}

export function SessionsLoadMoreSection({
  visible,
  isLoadingMore,
  loadMoreError,
  onLoadMore,
}: SessionsLoadMoreSectionProps) {
  if (!visible && !loadMoreError && !isLoadingMore) return null

  return (
    <div className="space-y-3 pt-2" aria-live="polite">
      {visible && (
        <div className="flex flex-col items-center gap-3">
          <Button variant="outline" onClick={onLoadMore} disabled={isLoadingMore}>
            {isLoadingMore ? <Spinner className="mr-2 h-4 w-4" /> : null}
            {isLoadingMore ? "Loading more sessions…" : "Load more"}
          </Button>
          {isLoadingMore && (
            <div className="w-full max-w-4xl space-y-2 rounded-[1.5rem] border border-dashed border-border/70 bg-muted/20 p-4">
              <p className="text-center text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Fetching the next page…
              </p>
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {loadMoreError && (
        <p className="text-center text-sm text-destructive">{loadMoreError}</p>
      )}
    </div>
  )
}
