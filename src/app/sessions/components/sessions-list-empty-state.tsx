"use client"

import type { LucideIcon } from "lucide-react"
import Link from "next/link"

import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"

type SessionsListEmptyStateProps = {
  client: unknown
  hasConfiguredApiKey: boolean
  hasSearchOrFilter: boolean
  iconWhenNoClient: LucideIcon
  iconWhenFiltered: LucideIcon
  iconWhenEmpty: LucideIcon
  onClearFilters: () => void
}

// eslint-disable-next-line complexity
export function SessionsListEmptyState({
  client,
  hasConfiguredApiKey,
  hasSearchOrFilter,
  iconWhenNoClient,
  iconWhenFiltered,
  iconWhenEmpty,
  onClearFilters,
}: SessionsListEmptyStateProps) {
  return (
    <EmptyState
      icon={!client ? iconWhenNoClient : hasSearchOrFilter ? iconWhenFiltered : iconWhenEmpty}
      title={
        !client
          ? hasConfiguredApiKey
            ? "Client unavailable"
            : "API key required"
          : hasSearchOrFilter
            ? "No matches found"
            : "No sessions found"
      }
      description={
        !client
          ? hasConfiguredApiKey
            ? "Reload the app and try again."
            : "Add your Jules API key in settings before viewing sessions."
          : hasSearchOrFilter
            ? "Try adjusting your filters or search query."
            : "Start your first automation session to get things moving."
      }
      action={
        !client ? (
          hasConfiguredApiKey ? (
            <Button variant="outline" onClick={() => window.location.reload()}>Reload</Button>
          ) : (
            <Button asChild>
              <Link href="/settings">Open Settings</Link>
            </Button>
          )
        ) : hasSearchOrFilter ? (
          <Button variant="outline" onClick={onClearFilters}>Clear Filters</Button>
        ) : (
          <Button asChild>
            <Link href="/sessions/new">Create Session</Link>
          </Button>
        )
      }
      className="min-h-[280px] border-none bg-transparent shadow-none"
    />
  )
}
