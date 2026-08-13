"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Inbox,
  PlusCircle,
  ShieldAlert,
  Settings,
} from "lucide-react"
import { cn } from "@/lib/utils"

const navItems: { href: string; label: string; icon: typeof LayoutDashboard }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/sessions/new", label: "New", icon: PlusCircle },
  { href: "/adversarial", label: "Threat Lab", icon: ShieldAlert },
  { href: "/settings", label: "Settings", icon: Settings },
]

export function MobileNav() {
  const pathname = usePathname()

  const isActive = (href: string) => {
    if (href === "/inbox") return pathname === "/" || pathname.startsWith("/inbox")
    return pathname.startsWith(href)
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:hidden">
      <div className="mx-auto flex h-16 max-w-screen-sm items-center rounded-[1.35rem] border border-border/80 bg-background/94 px-1.5 shadow-[0_10px_35px_-18px_rgba(15,23,42,0.45)] backdrop-blur supports-[backdrop-filter]:bg-background/82">
        {navItems.map((item) => {
          const active = isActive(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-full min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 transition-all",
                active
                  ? "bg-accent text-foreground shadow-token-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className={cn("h-5 w-5 shrink-0", active && "stroke-[2.5]")} />
              <span
                className={cn(
                  "max-w-full whitespace-normal text-center text-[0.7rem] leading-tight sm:text-xs",
                  active ? "font-semibold" : "font-medium",
                )}
                title={item.label}
              >
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
