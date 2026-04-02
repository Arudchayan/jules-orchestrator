import { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon: LucideIcon
  title: string
  description: string
  action?: React.ReactNode
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "animate-in fade-in-50 flex min-h-[360px] flex-col items-center justify-center rounded-[1.75rem] border border-border/70 bg-[linear-gradient(180deg,hsl(var(--card))_0%,hsl(var(--background))_100%)] px-6 py-10 text-center shadow-sm shadow-black/5 md:px-10",
        className
      )}
      {...props}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-border/80 bg-muted/55 shadow-sm shadow-black/5">
        <Icon className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="mt-6 text-xl font-semibold tracking-tight text-foreground md:text-2xl">{title}</h3>
      <p className="mb-8 mt-3 max-w-md text-sm leading-7 text-muted-foreground md:text-base">
        {description}
      </p>
      {action}
    </div>
  )
}
