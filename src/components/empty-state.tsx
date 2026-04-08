import type { HTMLAttributes, ReactNode } from "react"
import { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface EmptyStateProps extends HTMLAttributes<HTMLDivElement> {
  icon: LucideIcon
  title: string
  description: string
  action?: ReactNode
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
      role="status"
      className={cn(
        "animate-in fade-in-50 flex min-h-[360px] flex-col items-center justify-center rounded-[1.75rem] border border-border/70 bg-card-gradient px-6 py-10 text-center shadow-token-sm md:px-10",
        className
      )}
      {...props}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-border/80 bg-muted/55 shadow-token-sm">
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
