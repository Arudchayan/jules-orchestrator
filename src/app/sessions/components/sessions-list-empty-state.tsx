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

export function SessionsListEmptyState({
  client,
  hasConfiguredApiKey,
  hasSearchOrFilter,
  iconWhenNoClient,
  iconWhenFiltered,
  iconWhenEmpty,
  onClearFilters,
}: SessionsListEmptyStateProps) {
  let icon = iconWhenEmpty;
  let title = "No sessions found";
  let description = "Start your first automation session to get things moving.";
  let action = (
    <Button asChild>
      <Link href="/sessions/new">Create Session</Link>
    </Button>
  );

  if (!client) {
    icon = iconWhenNoClient;
    if (hasConfiguredApiKey) {
      title = "Client unavailable";
      description = "Reload the app and try again.";
      action = <Button variant="outline" onClick={() => window.location.reload()}>Reload</Button>;
    } else {
      title = "API key required";
      description = "Add your Jules API key in settings before viewing sessions.";
      action = (
        <Button asChild>
          <Link href="/settings">Open Settings</Link>
        </Button>
      );
    }
  } else if (hasSearchOrFilter) {
    icon = iconWhenFiltered;
    title = "No matches found";
    description = "Try adjusting your filters or search query.";
    action = <Button variant="outline" onClick={onClearFilters}>Clear Filters</Button>;
  }

  return (
    <EmptyState
      icon={icon}
      title={title}
      description={description}
      action={action}
      className="min-h-[280px] border-none bg-transparent shadow-none"
    />
  )
}
