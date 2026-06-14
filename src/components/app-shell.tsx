"use client"

import dynamic from "next/dynamic"
import { usePathname } from "next/navigation"
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { AppHeader } from "@/components/app-header"
import { MobileNav } from "@/components/mobile-nav"
import { GlobalDropzone } from "@/components/global-dropzone"
import { ErrorBoundary } from "@/components/error-boundary"
import { BreadcrumbDetailProvider } from "@/components/breadcrumb-detail-context"
import { KeyboardShortcuts } from "@/components/keyboard-shortcuts"

const CommandMenu = dynamic(() => import("@/components/command-menu").then((mod) => mod.CommandMenu), { ssr: false, loading: () => null })

const AUTH_PATHS = ["/login", "/signup", "/forgot-password", "/reset-password", "/update-password"]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isAuthPage = AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/") || pathname.startsWith(p + "?"))

  if (isAuthPage) {
    return <>{children}</>
  }

  return (
    <>
      <CommandMenu />
      <KeyboardShortcuts />
      <GlobalDropzone />
      <SidebarProvider>
        <BreadcrumbDetailProvider>
          <AppSidebar />
          <SidebarInset
            id="main-content"
            tabIndex={-1}
            className="min-w-0 overflow-x-hidden overflow-y-auto border border-border/60 bg-[linear-gradient(180deg,hsl(var(--background))_0%,hsl(var(--background))_45%,hsl(var(--accent)/0.16)_100%)]"
          >
            <AppHeader />
            <div
              className={`flex min-h-0 min-w-0 flex-1 flex-col gap-4 px-3 pt-4 md:gap-6 md:px-5 md:pb-6 md:pt-5 lg:px-7 lg:pt-6 ${
                pathname.startsWith("/sessions/new")
                  ? "pb-[calc(6.25rem+env(safe-area-inset-bottom))]"
                  : "pb-[calc(4.75rem+env(safe-area-inset-bottom))]"
              }`}
            >
              <ErrorBoundary>
                <div className="mx-auto w-full min-w-0 max-w-[1440px]">{children}</div>
              </ErrorBoundary>
            </div>
          </SidebarInset>
          <MobileNav />
        </BreadcrumbDetailProvider>
      </SidebarProvider>
    </>
  )
}
