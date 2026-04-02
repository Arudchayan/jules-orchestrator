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
import { useSession } from "next-auth/react"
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
      { title: "Memory", url: "/memory", feature: "memory" },
      { title: "Skills", url: "/skills", feature: "skills" },
    ],
  },
]

function filterNavForFeatures(
  sections: NavSection[],
  disabled: Set<FeatureKey>,
): { title: string; url: string; icon: React.ElementType; items: { title: string; url: string }[] }[] {
  return sections
    .map((section) => ({
      title: section.title,
      url: section.url,
      icon: section.icon,
      items: section.items
        .filter((sub) => !sub.feature || isFeatureEnabled(sub.feature, disabled))
        .map(({ title, url }) => ({ title, url })),
    }))
    .filter((section) => section.items.length > 0)
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { data: session } = useSession()
  const userData = {
    name: session?.user?.name ?? session?.user?.email ?? "Account",
    email: session?.user?.email ?? "",
    avatar: session?.user?.image ?? "",
  }

  const disabled = React.useMemo(() => getDisabledFeatures(), [])
  const navMain = React.useMemo(
    () => filterNavForFeatures(navSections, disabled),
    [disabled],
  )

  return (
    <Sidebar collapsible="icon" variant="inset" {...props}>
      <SidebarHeader className="gap-3 border-b border-sidebar-border/80 px-2 pb-3 pt-2">
        <div className="rounded-2xl border border-sidebar-border/80 bg-sidebar-accent/55 p-2 shadow-sm shadow-black/5">
          <div className="flex items-center gap-3 px-1 py-1">
            <div className="flex aspect-square size-9 items-center justify-center rounded-2xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm shadow-black/10">
              <Bot className="size-4" />
            </div>
            <div className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
              <span className="truncate text-sm font-semibold text-sidebar-foreground">Jules Orchestrator</span>
              <span className="truncate text-xs text-sidebar-foreground/70">
                Automation control center
              </span>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2 px-1 group-data-[collapsible=icon]:hidden">
            <span className="inline-flex items-center rounded-full border border-sidebar-border/80 bg-sidebar px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/70">
              Workspace
            </span>
            <span className="text-xs text-sidebar-foreground/70">Ship, review, and automate sessions faster</span>
          </div>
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
