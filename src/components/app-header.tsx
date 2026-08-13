"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { Command, Search, Link2, Link2Off } from "lucide-react"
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
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import { useBreadcrumbSessionDetailTitle } from "@/components/breadcrumb-detail-context"
import { useJulesApiKeyConfigured } from "@/hooks/use-jules-api-key"
import { computeCommanderRank, loadDrillProgress, summarizeDrillProgress } from "@/modules/adversarial/drill-progress"

const ROUTE_META: Record<string, { label: string; section?: string }> = {
  inbox: { label: "Inbox", section: "Dashboard" },
  dashboard: { label: "Dashboard", section: "Dashboard" },
  analytics: { label: "Analytics", section: "Delivery" },
  audit: { label: "Audit", section: "Delivery" },
  adversarial: { label: "Adversarial", section: "Delivery" },
  sessions: { label: "Sessions", section: "Delivery" },
  workflows: { label: "Workflows", section: "Delivery" },
  integrations: { label: "Integrations", section: "Configuration" },
  settings: { label: "Settings", section: "Configuration" },
  team: { label: "Team", section: "Configuration" },
  setup: { label: "Setup", section: "Configuration" },
  automation: { label: "Automation", section: "Configuration" },
  new: { label: "New" },
}

function truncateMiddle(value: string, maxLen: number) {
  if (value.length <= maxLen) return value
  const keep = maxLen - 1
  const head = Math.ceil(keep / 2)
  const tail = Math.floor(keep / 2)
  return `${value.slice(0, head)}…${value.slice(-tail)}`
}

export function AppHeader() {
  const { sessionDetailTitle } = useBreadcrumbSessionDetailTitle()
  const julesKeyConfigured = useJulesApiKeyConfigured()
  const [modKey, setModKey] = React.useState("Ctrl")
  const [mounted, setMounted] = React.useState(false)
  const rank = computeCommanderRank(mounted ? loadDrillProgress() : {})
  const drillSummary = summarizeDrillProgress(mounted ? loadDrillProgress() : {})

  React.useEffect(() => {
    setMounted(true)
  }, [])

  React.useEffect(() => {
    const isApple =
      typeof navigator !== "undefined" &&
      (/Mac|iPhone|iPad|iPod/i.test(navigator.platform) ||
        /Mac OS X/.test(navigator.userAgent))
    setModKey(isApple ? "⌘" : "Ctrl")
  }, [])

  const pathname = usePathname()
  const segments = pathname.split("/").filter(Boolean)
  const firstSegment = segments[0]
  const sectionLabel = firstSegment ? ROUTE_META[firstSegment]?.section : "Dashboard"

  const isSessionDetail =
    segments[0] === "sessions" &&
    segments.length === 2 &&
    segments[1] !== "new" &&
    Boolean(segments[1])

  const breadcrumbLabelForSegment = (segment: string, index: number) => {
    const isLast = index === segments.length - 1
    if (isSessionDetail && isLast && sessionDetailTitle) {
      return truncateMiddle(sessionDetailTitle, 40)
    }
    let label = ROUTE_META[segment]?.label || segment
    if (segment.length > 20 && !ROUTE_META[segment]) {
      label = truncateMiddle(segment, 24)
    }
    return label
  }

  const currentLabel = segments.length > 0
    ? (() => {
        const lastSegment = segments[segments.length - 1]
        if (isSessionDetail && sessionDetailTitle) {
          return truncateMiddle(sessionDetailTitle, 28)
        }
        let label = ROUTE_META[lastSegment]?.label || lastSegment
        if (lastSegment.length > 20 && !ROUTE_META[lastSegment]) label = truncateMiddle(lastSegment, 20)
        return label
      })()
    : "Dashboard"

  return (
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/92 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="flex min-h-16 items-center justify-between gap-3 px-3 py-3 transition-[width,height] ease-linear group-has-[[data-collapsible=icon]]/sidebar-wrapper:min-h-14 md:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <SidebarTrigger className="-ml-1 hidden rounded-xl border border-border/70 bg-card/70 text-muted-foreground hover:bg-accent hover:text-foreground md:flex" />
          <Separator orientation="vertical" className="hidden h-8 md:block" />

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 md:hidden">
              <span className="ui-label-caps inline-flex items-center rounded-full border border-border/70 bg-muted/55 px-2.5 py-1 tracking-[0.18em] text-muted-foreground">
                {sectionLabel}
              </span>
            </div>

            <Breadcrumb className="hidden md:flex">
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink href="/">Dashboard</BreadcrumbLink>
                </BreadcrumbItem>
                {segments.length > 0 && <BreadcrumbSeparator />}

                {segments.map((segment, index) => {
                  const isLast = index === segments.length - 1
                  const href = `/${segments.slice(0, index + 1).join("/")}`

                  const label = breadcrumbLabelForSegment(segment, index)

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

            <div className="flex min-w-0 items-center gap-2 md:hidden">
              <span className="truncate text-sm font-semibold text-foreground">
                {currentLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <Link
            href="/adversarial"
            className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/8 px-3 py-1.5 text-[11px] font-semibold text-primary shadow-token-sm transition-colors hover:bg-primary/15"
            aria-label={`Commander rank ${rank.label}, ${drillSummary.completed} drills completed`}
          >
            <span className="relative flex h-2 w-2" aria-hidden>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-40" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            {mounted ? rank.label : "Recruit"}
            <span className="hidden text-muted-foreground lg:inline">
              · {mounted ? drillSummary.completed : 0} drills
            </span>
          </Link>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/75 px-2.5 py-1 text-[11px] text-muted-foreground shadow-token-sm"
            title={julesKeyConfigured ? "Jules API key is configured in this browser" : "Add a Jules API key in Settings"}
          >
            {julesKeyConfigured ? (
              <Link2 className="h-3 w-3 text-primary" aria-hidden />
            ) : (
              <Link2Off className="h-3 w-3" aria-hidden />
            )}
            <span className="hidden lg:inline">{julesKeyConfigured ? "Jules" : "No key"}</span>
          </span>
          <ThemeToggle />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const event = new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true })
              document.dispatchEvent(event)
            }}
            className="h-9 gap-2 rounded-full border-border/70 bg-card/75 px-3 text-xs font-normal text-muted-foreground shadow-token-sm hover:bg-accent hover:text-foreground"
          >
            <Search className="h-3.5 w-3.5" />
            Quick search
            <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-background px-2 py-0.5 font-medium text-foreground">
              {modKey === "⌘" ? <Command className="h-3 w-3" /> : <span className="text-[10px] font-bold">Ctrl</span>} K
            </span>
          </Button>
        </div>
      </div>
    </header>
  )
}
