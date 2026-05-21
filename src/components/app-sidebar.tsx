"use client"

import * as React from "react"
import { Bot, Settings2, SquareTerminal, Workflow } from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import { useUser } from "@/lib/supabase/auth-hooks"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarSeparator,
  SidebarRail,
} from "@/components/ui/sidebar"
import {
  type FeatureKey,
  getDisabledFeatures,
  isFeatureEnabled,
} from "@/lib/feature-flags"

type NavSubItem = { title: string; url: string; feature?: FeatureKey }

type NavSection = {
  title: string
  url: string
  icon: React.ElementType
  items: NavSubItem[]
}

const navSections: NavSection[] = [
  {
    title: "Dashboard",
    url: "/",
    icon: SquareTerminal,
    items: [{ title: "Overview", url: "/" }],
  },
  {
    title: "Jules",
    url: "/sessions",
    icon: Workflow,
    items: [
      { title: "Sessions", url: "/sessions", feature: "sessions" },
      { title: "Running", url: "/sessions?status=running", feature: "sessions" },
      { title: "Workflows", url: "/workflows", feature: "workflows" },
    ],
  },
  {
    title: "Automation",
    url: "/integrations",
    icon: Settings2,
    items: [{ title: "Integrations", url: "/integrations", feature: "integrations" }],
  },
]

function filterNavForFeatures(
  sections: NavSection[],
  disabled: Set<FeatureKey>,
): { title: string; url: string; icon: React.ElementType; items: { title: string; url: string }[] }[] {
  const result: { title: string; url: string; icon: React.ElementType; items: { title: string; url: string }[] }[] = []
  for (const section of sections) {
    const items: { title: string; url: string }[] = []
    for (const sub of section.items) {
      if (!sub.feature || isFeatureEnabled(sub.feature, disabled)) {
        items.push({ title: sub.title, url: sub.url })
      }
    }
    if (items.length > 0) {
      result.push({
        title: section.title,
        url: section.url,
        icon: section.icon,
        items,
      })
    }
  }
  return result
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user } = useUser()
  const userData = React.useMemo(() => {
    const email = user?.email?.trim() ?? ""
    const name = user?.name?.trim() ?? ""
    const duplicate = Boolean(name && email && name === email)
    return {
      name: duplicate ? email : name || email || "Account",
      email: duplicate ? "" : email,
      avatar: user?.image ?? "",
    }
  }, [user?.email, user?.image, user?.name])

  const disabled = React.useMemo(() => getDisabledFeatures(), [])
  const navMain = React.useMemo(
    () => filterNavForFeatures(navSections, disabled),
    [disabled],
  )

  return (
    <Sidebar collapsible="icon" variant="inset" {...props}>
      <SidebarHeader className="border-b border-sidebar-border/80 px-2 py-2">
        <div className="flex items-center gap-3 px-1">
          <div className="flex aspect-square size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
            <Bot className="size-4" />
          </div>
          <span className="min-w-0 truncate text-sm font-semibold text-sidebar-foreground group-data-[collapsible=icon]:hidden">
            Jules Orchestrator
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navMain} />
      </SidebarContent>
      <SidebarSeparator />
      <SidebarFooter className="pt-1">
        <NavUser user={userData} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
