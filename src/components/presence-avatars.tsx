"use client"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import {
  getPresenceColor,
  getPresenceInitials,
  getPresenceMembers,
} from "@/lib/presence"

type PresenceAvatarsProps = {
  seed: string
  max?: number
  className?: string
  size?: "sm" | "md"
}

const sizeClasses: Record<NonNullable<PresenceAvatarsProps["size"]>, string> = {
  sm: "h-7 w-7 text-[10px]",
  md: "h-8 w-8 text-xs",
}

export function PresenceAvatars({
  seed,
  max = 4,
  className,
  size = "sm",
}: PresenceAvatarsProps) {
  const members = getPresenceMembers(seed, max)

  return (
    <div className={cn("flex items-center -space-x-2", className)}>
      {members.map((member, index) => {
        const initials = getPresenceInitials(member.name)
        const color = getPresenceColor(member.id)
        const ring =
          member.status === "active"
            ? "ring-2 ring-emerald-400/70"
            : "ring-1 ring-muted-foreground/40"

        return (
          <div key={member.id} className="relative">
            <Avatar
              className={cn(
                "border border-background/70",
                sizeClasses[size],
                color,
                ring
              )}
            >
              <AvatarFallback className="bg-transparent font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            {index === members.length - 1 && members.length > 1 ? null : (
              <span className="sr-only">{member.name}</span>
            )}
          </div>
        )
      })}
      <span className="text-xs text-muted-foreground pl-2">
        {members.length} active
      </span>
    </div>
  )
}
