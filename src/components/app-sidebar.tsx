"use client"

import * as React from "react"
import {
  Bot,
  ChartNoAxesCombined,
  FileText,
  Inbox,
  LayoutDashboard,
  ListChecks,
  ShieldAlert,
  Settings,
  Users,
  Wrench,
  Workflow,
  Zap,
} from "lucide-react"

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
  items: (NavSubItem & { icon: React.ElementType })[]
}

const navSections: NavSection[] = [
  {
    title: "Command Center",
    url: "/inbox",
    icon: Inbox,
    items: [
      { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
      { title: "Inbox", url: "/inbox", icon: Inbox },
    ],
  },
  {
    title: "Delivery",
    url: "/sessions/new",
    icon: Bot,
    items: [
      { title: "New Session", url: "/sessions/new", icon: Bot },
      { title: "Analytics", url: "/analytics", icon: ChartNoAxesCombined },
      { title: "Audit", url: "/audit", icon: ListChecks },
      { title: "Adversarial", url: "/adversarial", icon: ShieldAlert },
    ],
  },
  {
    title: "Automation",
    url: "/automation/runs",
    icon: Workflow,
    items: [
      { title: "Run History", url: "/automation/runs", icon: ListChecks, feature: "workflows" },
      { title: "Workflows", url: "/workflows", icon: Workflow, feature: "workflows" },
      { title: "Templates", url: "/automation/templates", icon: FileText, feature: "workflows" },
    ],
  },
  {
    title: "Configuration",
    url: "/integrations",
    icon: Zap,
    items: [
      { title: "Triggers", url: "/integrations", icon: Zap, feature: "integrations" },
      { title: "Settings", url: "/settings", icon: Settings },
      { title: "Team", url: "/settings/team", icon: Users },
      { title: "Setup", url: "/setup", icon: Wrench },
    ],
  },
]

function filterNavForFeatures(
  sections: NavSection[],
  disabled: Set<FeatureKey>,
): {
  title: string
  url: string
  icon: React.ElementType
  items: { title: string; url: string; icon: React.ElementType }[]
}[] {
  const result: {
    title: string
    url: string
    icon: React.ElementType
    items: { title: string; url: string; icon: React.ElementType }[]
  }[] = []
  for (const section of sections) {
    const items: { title: string; url: string; icon: React.ElementType }[] = []
    for (const sub of section.items) {
      if (!sub.feature || isFeatureEnabled(sub.feature, disabled)) {
        items.push({ title: sub.title, url: sub.url, icon: sub.icon })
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
            Jules Fleet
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
