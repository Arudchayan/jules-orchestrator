"use client"

import { Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/empty-state"

type NoResultsEmptyStateProps = {
  searchQuery: string
  onClearSearch: () => void
}

export function NoResultsEmptyState({ searchQuery, onClearSearch }: NoResultsEmptyStateProps) {
  return (
    <EmptyState
      icon={Search}
      title="No results found"
      description={`We couldn't find any integrations matching "${searchQuery}".`}
      action={
        <Button variant="outline" className="rounded-xl" onClick={onClearSearch}>
          Clear search
        </Button>
      }
    />
  )
}
