"use client"

import * as React from "react"
import {
  Bot,
  LifeBuoy,
  Settings2,
  SquareTerminal,
  Workflow,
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
  items: NavSubItem[]
}

const navSections: NavSection[] = [
  {
    title: "Dashboard",
    url: "/",
    icon: SquareTerminal,
    items: [
      { title: "Overview", url: "/" },
      { title: "Live Activity", url: "/activity", feature: "activity" },
      { title: "Analytics", url: "/analytics", feature: "analytics" },
      { title: "System Health", url: "/health", feature: "health" },
    ],
  },
  {
    title: "Delivery",
    url: "/sessions",
    icon: Workflow,
    items: [
      { title: "Sessions", url: "/sessions", feature: "sessions" },
      { title: "Running", url: "/sessions?status=running", feature: "sessions" },
      { title: "Workflows", url: "/workflows", feature: "workflows" },
      { title: "Runbooks", url: "/runbooks", feature: "runbooks" },
      { title: "Scheduler", url: "/scheduler", feature: "scheduler" },
    ],
  },
  {
    title: "Operations",
    url: "/incidents",
    icon: LifeBuoy,
    items: [
      { title: "Incidents", url: "/incidents", feature: "incidents" },
      { title: "Audit Log", url: "/audit", feature: "audit" },
      { title: "Search", url: "/search", feature: "search" },
      { title: "Templates", url: "/templates", feature: "templates" },
    ],
  },
  {
    title: "Configuration",
    url: "/settings",
    icon: Settings2,
    items: [
      { title: "Integrations", url: "/integrations", feature: "integrations" },
      { title: "Alerts", url: "/alerts", feature: "alerts" },
      { title: "Sources", url: "/sources", feature: "sources" },
      { title: "Models", url: "/models", feature: "models" },
      { title: "Agent Groups", url: "/agents", feature: "agents" },
      { title: "Skills", url: "/skills", feature: "skills" },
    ],
  },
]

function filterNavForFeatures(
  sections: NavSection[],
  disabled: Set<FeatureKey>,
): { title: string; url: string; icon: React.ElementType; items: { title: string; url: string }[] }[] {
  const result: { title: string; url: string; icon: React.ElementType; items: { title: string; url: string }[] }[] = [];

  for (const section of sections) {
    const activeItems: { title: string; url: string }[] = [];

    for (const sub of section.items) {
      if (!sub.feature || isFeatureEnabled(sub.feature, disabled)) {
        activeItems.push({ title: sub.title, url: sub.url });
      }
    }

    if (activeItems.length > 0) {
      result.push({
        title: section.title,
        url: section.url,
        icon: section.icon,
        items: activeItems,
      });
    }
  }

  return result;
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user } = useUser()
  const userData = {
    name: user?.name ?? user?.email ?? "Account",
    email: user?.email ?? "",
    avatar: user?.image ?? "",
  }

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
