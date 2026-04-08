"use client"

import { Search } from "lucide-react"

import { Button } from "@/components/ui/button"

type NoResultsEmptyStateProps = {
  searchQuery: string
  onClearSearch: () => void
}

export function NoResultsEmptyState({ searchQuery, onClearSearch }: NoResultsEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center rounded-xl border border-dashed">
      <div className="bg-muted p-4 rounded-full mb-4">
        <Search className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-medium">No results found</h3>
      <p className="text-muted-foreground max-w-sm mt-2 mb-6">
        We couldn&apos;t find any integrations matching &quot;{searchQuery}&quot;.
      </p>
      <Button variant="outline" onClick={onClearSearch}>
        Clear search
      </Button>
    </div>
  )
}
