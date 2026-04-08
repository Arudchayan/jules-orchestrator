import { Clock, Search } from "@/components/icons"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"

type SchedulerEmptyStateProps = {
  searchQuery: string
  onClearSearch: () => void
}

export function SchedulerEmptyState({
  searchQuery,
  onClearSearch,
}: SchedulerEmptyStateProps) {
  if (searchQuery) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center border rounded-xl border-dashed">
        <Search className="h-8 w-8 text-muted-foreground mb-4 opacity-20" />
        <p className="text-sm font-medium">No jobs found matching your search.</p>
        <Button
          variant="link"
          onClick={onClearSearch}
          className="mt-2 text-muted-foreground"
        >
          Clear search
        </Button>
      </div>
    )
  }

  return (
    <EmptyState
      icon={Clock}
      title="No scheduled jobs"
      description="Schedule a workflow with cron."
      className="border-dashed"
    />
  )
}
