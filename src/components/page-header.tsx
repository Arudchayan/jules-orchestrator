import { cn } from "@/lib/utils"

interface PageHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string
  description?: string
  children?: React.ReactNode // For actions (buttons)
}

export function PageHeader({
  title,
  description,
  children,
  className,
  ...props
}: PageHeaderProps) {
  return (
    <div
      className={cn("flex flex-col gap-3 rounded-xl border bg-card/70 p-4 md:gap-4 md:flex-row md:items-center md:justify-between md:p-5", className)}
      {...props}
    >
      <div className="space-y-1.5">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl md:text-3xl">{title}</h1>
        {description && (
          <p className="max-w-2xl text-muted-foreground text-xs md:text-sm lg:text-base">
            {description}
          </p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}
