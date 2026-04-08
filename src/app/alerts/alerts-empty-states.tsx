import { AlertCircle, Plus } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"

type AlertsEmptyStateProps = {
  onCreateRule: () => void
}

export function AlertsEmptyState({ onCreateRule }: AlertsEmptyStateProps) {
  return (
    <EmptyState
      icon={AlertCircle}
      title="No alert rules yet"
      description="Define conditions and actions for incoming alerts."
      action={
        <Button onClick={onCreateRule}>
          <Plus className="mr-2 h-4 w-4" />
          Create rule
        </Button>
      }
    />
  )
}

type AlertsNoMatchingRulesProps = {
  searchQuery: string
}

export function AlertsNoMatchingRules({ searchQuery }: AlertsNoMatchingRulesProps) {
  return (
    <div className="py-12 text-center text-muted-foreground">
      No alert rules found matching &quot;{searchQuery}&quot;
    </div>
  )
}
