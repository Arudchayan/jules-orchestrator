import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

import { CardTitle } from "@/components/ui/card"

const TONE_CLASSES = {
  primary: { badge: "bg-primary/10", icon: "text-primary" },
  warning: { badge: "bg-warning/10", icon: "text-warning" },
} as const

export function SettingsCardTitle({
  icon: Icon,
  tone = "primary",
  children,
}: {
  icon: LucideIcon
  tone?: keyof typeof TONE_CLASSES
  children: ReactNode
}) {
  const classes = TONE_CLASSES[tone]
  return (
    <CardTitle className="flex items-center gap-3">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${classes.badge}`}>
        <Icon className={`h-5 w-5 ${classes.icon}`} />
      </div>
      {children}
    </CardTitle>
  )
}
