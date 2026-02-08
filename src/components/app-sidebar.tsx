"use client"

import * as React from "react"
import {
  AudioWaveform,
  BookOpen,
  Bot,
  Command,
  GalleryVerticalEnd,
  Settings2,
  SquareTerminal,
} from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import { TeamSwitcher } from "@/components/team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"

// This is sample data.
const data = {
  user: {
    name: "Jules User",
    email: "user@example.com",
    avatar: "",
  },
  teams: [
    {
      name: "Jules Corp",
      logo: GalleryVerticalEnd,
      plan: "Enterprise",
    },
    {
      name: "Acme Inc",
      logo: AudioWaveform,
      plan: "Startup",
    },
    {
      name: "Evil Corp",
      logo: Command,
      plan: "Free",
    },
  ],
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
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={data.teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={data.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
