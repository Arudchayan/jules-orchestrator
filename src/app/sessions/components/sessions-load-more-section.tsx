"use client"

import { Button } from "@/components/ui/button"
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
  if (!visible && !loadMoreError) return null

  return (
    <>
      {visible && (
        <div className="flex justify-center pt-2">
          <Button variant="outline" onClick={onLoadMore} disabled={isLoadingMore}>
            {isLoadingMore ? <Spinner className="mr-2 h-4 w-4" /> : null}
            Load more
          </Button>
        </div>
      )}
      {loadMoreError && (
        <p className="text-center text-sm text-destructive">{loadMoreError}</p>
      )}
    </>
  )
}
