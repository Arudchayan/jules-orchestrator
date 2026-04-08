"use client"

type RunbooksFilteredEmptyProps = {
  searchQuery: string
}

export function RunbooksFilteredEmpty({ searchQuery }: RunbooksFilteredEmptyProps) {
  return (
    <div className="text-center py-12 text-muted-foreground">
      No runbooks found matching &quot;{searchQuery}&quot;
    </div>
  )
}
