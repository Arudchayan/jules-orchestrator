"use client"

import { usePathname } from "next/navigation"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import React from "react"

const ROUTE_LABELS: Record<string, string> = {
  sessions: "Sessions",
  workflows: "Workflows",
  integrations: "Integrations",
  settings: "Settings",
  scheduler: "Scheduler",
  analytics: "Analytics",
  activity: "Activity",
  audit: "Audit Log",
  incidents: "Incidents",
  templates: "Templates",
  search: "Search",
  sources: "Sources",
  models: "Models",
  memory: "Memory",
  skills: "Skills",
  new: "New",
}

export function AppHeader() {
  const pathname = usePathname()
  const segments = pathname.split("/").filter(Boolean)

  const currentLabel = segments.length > 0
    ? (() => {
        const lastSegment = segments[segments.length - 1]
        let label = ROUTE_LABELS[lastSegment] || lastSegment
        if (lastSegment.length > 20 && !ROUTE_LABELS[lastSegment]) label = "Details"
        return label
      })()
    : "Dashboard"

  return (
    <header className="flex h-14 md:h-16 shrink-0 items-center gap-2 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-3 md:px-4 transition-[width,height] ease-linear group-has-[[data-collapsible=icon]]/sidebar-wrapper:h-12 sticky top-0 z-10">
      <SidebarTrigger className="-ml-1 hidden md:flex" />
      <Separator orientation="vertical" className="mr-2 h-4 hidden md:block" />

      {/* Mobile: show page title */}
      <span className="font-semibold text-sm md:hidden truncate">{currentLabel}</span>

      {/* Desktop: full breadcrumbs */}
      <Breadcrumb className="hidden md:flex">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Dashboard</BreadcrumbLink>
          </BreadcrumbItem>
          {segments.length > 0 && <BreadcrumbSeparator />}

          {segments.map((segment, index) => {
            const isLast = index === segments.length - 1
            const href = `/${segments.slice(0, index + 1).join("/")}`

            let label = ROUTE_LABELS[segment] || segment

            if (segment.length > 20 && !ROUTE_LABELS[segment]) {
              label = "Details"
            }

            return (
              <React.Fragment key={href}>
                <BreadcrumbItem>
                  {isLast ? (
                    <BreadcrumbPage>{label}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink href={href}>{label}</BreadcrumbLink>
                  )}
                </BreadcrumbItem>
                {!isLast && <BreadcrumbSeparator />}
              </React.Fragment>
            )
          })}
        </BreadcrumbList>
      </Breadcrumb>
    </header>
  )
}
