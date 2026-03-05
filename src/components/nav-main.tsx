"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import {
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
      <ul className="grid gap-2">
        {items.map((item) => {
          const itemIsActive = isRouteActive(item.url)
          const hasActiveChild = item.items?.some((subItem) => isRouteActive(subItem.url)) ?? false

          return (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                asChild
                isActive={itemIsActive || item.isActive || hasActiveChild}
                tooltip={item.title}
              >
                <Link href={item.url} aria-current={itemIsActive ? "page" : undefined}>
                  {item.icon && <item.icon />}
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
              <SidebarMenuSub>
                {item.items?.map((subItem) => (
                  <SidebarMenuSubItem key={subItem.title}>
                    <SidebarMenuSubButton
                      asChild
                      isActive={isRouteActive(subItem.url)}
                      aria-current={isRouteActive(subItem.url) ? "page" : undefined}
                    >
                      <Link href={subItem.url}>
                        <span>{subItem.title}</span>
                      </Link>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                ))}
              </SidebarMenuSub>
            </SidebarMenuItem>
          )
        })}
      </ul>
    </nav>
  )
}
