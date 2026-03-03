"use client"

import * as React from "react"
import {
  BookOpen,
  Bot,
  Settings2,
  SquareTerminal,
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
      isActive: true,
      items: [
        {
          title: "Overview",
          url: "/",
        },
        {
          title: "Activity",
          url: "/activity",
        },
        {
          title: "Search",
          url: "/search",
        },
        {
          title: "Audit Log",
          url: "/audit",
        },
        {
          title: "Incidents",
          url: "/incidents",
        },
        {
          title: "Analytics",
          url: "/analytics",
        },
        {
          title: "Codebase Health",
          url: "/health",
        },
      ],
    },
    {
      title: "Sessions",
      url: "/sessions",
      icon: Bot,
      items: [
        {
          title: "Active Sessions",
          url: "/sessions?status=running",
        },
        {
          title: "History",
          url: "/sessions",
        },
      ],
    },
    {
      title: "Workflows",
      url: "/workflows",
      icon: BookOpen,
      items: [
        {
          title: "All Workflows",
          url: "/workflows",
        },
        {
          title: "Runbooks",
          url: "/runbooks",
        },
        {
          title: "Templates",
          url: "/templates",
        },
        {
          title: "Scheduler",
          url: "/scheduler",
        },
      ],
    },
    {
      title: "Configuration",
      url: "#",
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
        {
          title: "Settings",
          url: "/settings",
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
