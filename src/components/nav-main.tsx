"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

export function NavMain({
  items,
}: {
  items: {
    title: string
    url: string
    icon: React.ElementType
    isActive?: boolean
    items: {
      title: string
      url: string
      icon: React.ElementType
    }[]
  }[]
}) {
  const pathname = usePathname()
  const isRouteActive = React.useCallback(
    (targetUrl: string) => {
      const pathOnly = targetUrl.split("?")[0]
      if (pathOnly === "/") return pathname === "/"
      return pathname === pathOnly || pathname.startsWith(`${pathOnly}/`)
    },
    [pathname]
  )

  return (
    <nav aria-label="Primary">
      <div className="space-y-5 px-2 py-3">
        {items.map((item) => {
          const hasActiveChild = item.items.some((subItem) => isRouteActive(subItem.url))

          return (
            <SidebarGroup
              key={item.title}
              className="group-data-[collapsible=icon]:hidden"
            >
              <SidebarGroupLabel className="ui-label-caps flex h-auto items-center gap-2 px-2 pb-2 text-[11px] tracking-[0.16em] text-sidebar-foreground/50">
                <item.icon className="h-3.5 w-3.5" aria-hidden />
                <span className="truncate">{item.title}</span>
                {hasActiveChild ? (
                  <span className="status-dot ml-auto h-1.5 w-1.5 bg-sidebar-primary" aria-hidden />
                ) : null}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {item.items.map((subItem) => {
                    const subActive = isRouteActive(subItem.url)
                    return (
                      <SidebarMenuItem key={subItem.url}>
                        <SidebarMenuButton
                          asChild
                          isActive={subActive}
                          tooltip={subItem.title}
                          className="h-9 rounded-lg px-2.5 text-sm font-medium text-sidebar-foreground/82 data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-foreground data-[active=true]:shadow-sm"
                        >
                          <Link
                            href={subItem.url}
                            aria-current={subActive ? "page" : undefined}
                            aria-label={subItem.title}
                            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
                          >
                            <subItem.icon
                              className={subActive ? "text-sidebar-primary" : "text-sidebar-foreground/60"}
                              aria-hidden
                            />
                            <span className="truncate">{subItem.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        })}
      </div>
    </nav>
  )
}
