"use client"

type WorkflowsStatsSectionProps = {
  totalCount: number
  configuredCount: number
  runningCount: number
}

export function WorkflowsStatsSection({
  totalCount,
  configuredCount,
  runningCount,
}: WorkflowsStatsSectionProps) {
  return (
    <section className="rounded-[1.75rem] border border-border/70 bg-card-gradient p-5 shadow-token-sm md:p-6">
      <div className="grid gap-5 xl:grid-cols-[1fr_auto] xl:items-end">
        <p className="text-sm text-muted-foreground">
          Search, sort, then open the visual editor to edit steps.
        </p>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:max-w-md">
          <div className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-token-sm">
            <p className="ui-label-caps tracking-[0.16em] text-muted-foreground">Total</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{totalCount}</p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-token-sm">
            <p className="ui-label-caps tracking-[0.16em] text-muted-foreground">With steps</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{configuredCount}</p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-token-sm sm:col-span-1 col-span-2">
            <p className="ui-label-caps tracking-[0.16em] text-muted-foreground">Running</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{runningCount}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
