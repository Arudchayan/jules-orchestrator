import { cn } from "@/lib/utils"

interface PageHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string
  description?: string
  children?: React.ReactNode // For actions (buttons)
  eyebrow?: string
}

export function PageHeader({
  title,
  description,
  children,
  eyebrow,
  className,
  ...props
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "grid gap-5 border-b border-border/70 pb-5 md:gap-6 md:pb-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center",
        className,
      )}
      {...props}
    >
      <div className="space-y-3">
        {eyebrow && (
          <span className="ui-label-caps inline-flex w-fit items-center rounded-full border border-border/70 bg-muted/55 px-3 py-1 tracking-[0.18em] text-muted-foreground">
            <span className="status-dot mr-2 h-1.5 w-1.5 bg-primary" aria-hidden />
            {eyebrow}
          </span>
        )}
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl md:text-[2rem]">
            {title}
          </h1>
        </div>
        {description && (
          <p className="max-w-3xl text-sm leading-7 text-muted-foreground md:text-base">
            {description}
          </p>
        )}
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-2">
          {children}
        </div>
      )}
    </div>
  )
}
