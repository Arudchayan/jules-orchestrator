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
import { TeamSwitcher } from "@/components/team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"

const data = {
  navMain: [
    {
      title: "Dashboard",
      url: "/",
      icon: SquareTerminal,
      items: [
        {
          title: "Overview",
          url: "/",
        },
        {
          title: "Live Activity",
          url: "/activity",
        },
        {
          title: "Analytics",
          url: "/analytics",
        },
        {
          title: "System Health",
          url: "/health",
        },
      ],
    },
    {
      title: "Delivery",
      url: "/sessions",
      icon: Workflow,
      items: [
        {
          title: "Sessions",
          url: "/sessions",
        },
        {
          title: "Running",
          url: "/sessions?status=running",
        },
        {
          title: "Workflows",
          url: "/workflows",
        },
        {
          title: "Runbooks",
          url: "/runbooks",
        },
        {
          title: "Scheduler",
          url: "/scheduler",
        },
      ],
    },
    {
      title: "Operations",
      url: "/incidents",
      icon: LifeBuoy,
      items: [
        {
          title: "Incidents",
          url: "/incidents",
        },
        {
          title: "Audit Log",
          url: "/audit",
        },
        {
          title: "Search",
          url: "/search",
        },
        {
          title: "Templates",
          url: "/templates",
        },
      ],
    },
    {
      title: "Configuration",
      url: "/settings",
      icon: Settings2,
      items: [
        {
          title: "Integrations",
          url: "/integrations",
        },
        {
          title: "Alerts",
          url: "/alerts",
        },
        {
          title: "Sources",
          url: "/sources",
        },
        {
          title: "Models",
          url: "/models",
        },
        {
          title: "Memory",
          url: "/memory",
        },
        {
          title: "Skills",
          url: "/skills",
        },
      ],
    },
  ],
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { data: session } = useSession()
  const userData = {
    name: session?.user?.name ?? "Jules User",
    email: session?.user?.email ?? "",
    avatar: session?.user?.image ?? "",
  }

  const teams = [
    {
      name: "Jules Orchestrator",
      logo: Bot,
      plan: "Pro",
    },
  ]

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={userData} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
