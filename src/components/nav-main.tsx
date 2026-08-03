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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"

export function NavMain({
  items,
}: {
  items: {
    title: string
    url: string
    icon?: React.ElementType
    isActive?: boolean
    items?: {
      title: string
      url: string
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
      <div className="grid gap-3 px-2 py-2">
        {items.map((item) => {
          const itemIsActive = isRouteActive(item.url)
          const hasActiveChild = item.items?.some((subItem) => isRouteActive(subItem.url)) ?? false

          return (
            <SidebarGroup key={item.title} className="rounded-2xl border border-sidebar-border/70 bg-sidebar-accent/35 p-2 shadow-token-sm group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:shadow-none">
              <SidebarGroupLabel className="ui-label-caps h-auto px-2 pb-2 pt-1 tracking-[0.16em] text-sidebar-foreground/55">
                {item.title}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                    asChild
                    isActive={itemIsActive || item.isActive || hasActiveChild}
                    tooltip={item.title}
                    className="h-10 rounded-xl px-3 text-sm font-medium data-[active=true]:bg-sidebar data-[active=true]:shadow-sm"
                  >
                    <Link
                      href={item.url}
                      aria-current={itemIsActive ? "page" : undefined}
                      aria-label={item.title}
                      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
                    >
                      {item.icon && <item.icon />}
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                  <SidebarMenuSub className="mt-1 border-sidebar-border/80 py-1">
                    {item.items?.map((subItem) => (
                      <SidebarMenuSubItem key={subItem.title}>
                        <SidebarMenuSubButton
                          asChild
                          isActive={isRouteActive(subItem.url)}
                          aria-current={isRouteActive(subItem.url) ? "page" : undefined}
                          className="h-8 rounded-lg px-2.5 text-sidebar-foreground/78 data-[active=true]:bg-sidebar data-[active=true]:font-medium data-[active=true]:text-sidebar-foreground"
                        >
                          <Link
                            href={subItem.url}
                            aria-label={subItem.title}
                            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
                          >
                            <span>{subItem.title}</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                    </SidebarMenuSub>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        })}
      </div>
    </nav>
  )
}
