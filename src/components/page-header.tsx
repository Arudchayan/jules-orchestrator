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
      className={cn("flex flex-col gap-3 md:gap-4 md:flex-row md:items-center md:justify-between", className)}
      {...props}
    >
      <div className="space-y-1">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl md:text-3xl">{title}</h1>
        {description && (
          <p className="text-muted-foreground text-xs md:text-sm lg:text-base">
            {description}
          </p>
        )}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  )
}
