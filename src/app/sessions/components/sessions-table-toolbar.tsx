"use client"

import { Button } from "@/components/ui/button"

type SessionsTableToolbarProps = {
  hasActiveFilters: boolean
  onClearFilters: () => void
}

export function SessionsTableToolbar({
  hasActiveFilters,
  onClearFilters,
}: SessionsTableToolbarProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-border/70 px-5 py-5 md:flex-row md:items-end md:justify-between md:px-6">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">All sessions</h2>
      </div>
      {hasActiveFilters && (
        <Button variant="outline" className="rounded-xl" onClick={onClearFilters}>
          Clear filters
        </Button>
      )}
    </div>
  )
}
