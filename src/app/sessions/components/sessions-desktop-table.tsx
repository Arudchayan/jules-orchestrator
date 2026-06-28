"use client"

import Link from "next/link"
import * as React from "react"
import { useVirtualizer } from "@tanstack/react-virtual"

import { SessionStatus } from "@/components/session-status"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getSessionId } from "@/lib/jules-api"
import type { getSessionPresentation } from "@/lib/session-state"
import { cn } from "@/lib/utils"

import { dateFormatter } from "../sessions-constants"
import type { SearchableSession } from "./sessions-page-types"
import { SessionsRowActionsMenu } from "./sessions-row-actions-menu"

type SessionsDesktopTableProps = {
  sessions: SearchableSession[]
  getRepoLabel: (session: SearchableSession) => string
  onRequestDelete: (sessionId: string) => void
  getSessionPresentation: typeof getSessionPresentation
}

export const SessionsDesktopTable = React.memo(function SessionsDesktopTable({
  sessions,
  getRepoLabel,
  onRequestDelete,
  getSessionPresentation,
}: SessionsDesktopTableProps) {
  const parentRef = React.useRef<HTMLDivElement>(null)

  // eslint-disable-next-line react-hooks/incompatible-library -- useVirtualizer is safe in this context
  const rowVirtualizer = useVirtualizer({
    count: sessions.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 73, // Estimated height of a TableRow
    overscan: 10,
  })

  const virtualItems = rowVirtualizer.getVirtualItems()
  const paddingTop = virtualItems.length > 0 ? virtualItems[0]?.start ?? 0 : 0
  const paddingBottom =
    virtualItems.length > 0
      ? rowVirtualizer.getTotalSize() - (virtualItems[virtualItems.length - 1]?.end ?? 0)
      : 0

  return (
    <div ref={parentRef} className="h-full overflow-auto border rounded-md">
      <Table className="relative">
        <TableHeader className="sticky top-0 bg-background z-10">
          <TableRow className="border-border/70 hover:bg-transparent">
            <TableHead className="w-[100px]">ID</TableHead>
            <TableHead>Session</TableHead>
            <TableHead>Repository</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Created</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {paddingTop > 0 && (
            <TableRow>
              <TableCell colSpan={6} style={{ height: `${paddingTop}px` }} />
            </TableRow>
          )}
          {virtualItems.map((virtualRow) => {
            const session = sessions[virtualRow.index]
            const id = getSessionId(session)
            const rowLabel = session.title?.trim() || `Session ${id}`
            const presentation = getSessionPresentation(session.state)
            return (
              <TableRow
                key={id}
                aria-label={rowLabel}
                className={cn(
                  "group cursor-pointer border-border/70 transition-colors hover:bg-muted/35",
                  presentation.actionKind === "reply" &&
                    "bg-amber-50/55 hover:bg-amber-50/80 dark:bg-amber-950/10 dark:hover:bg-amber-950/20",
                  presentation.actionKind === "recover" &&
                    "bg-destructive/5 hover:bg-destructive/10",
                )}
                style={{
                  height: `${virtualRow.size}px`,
                }}
                onClick={() => window.location.href = `/sessions/${id}`}
                onKeyDown={(e) => { if (e.key === "Enter") window.location.href = `/sessions/${id}` }}
                tabIndex={0}
              >
                  <TableCell className="font-mono text-xs text-muted-foreground w-[100px]">
                    {id.substring(0, 8)}
                  </TableCell>
                  <TableCell className="font-medium">
                    <div className="flex flex-col">
                      <Link
                        href={`/sessions/${id}`}
                        className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="block max-w-[300px] truncate">
                          {session.title || "Untitled Session"}
                        </span>
                      </Link>
                      <span className="block max-w-[300px] truncate text-xs text-muted-foreground">
                        {session.prompt}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {getRepoLabel(session)}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start gap-1.5">
                      <SessionStatus state={session.state} />
                      {presentation.actionKind !== "none" ? (
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                            presentation.actionKind === "reply" &&
                              "border-amber-300/70 bg-amber-100 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200",
                            presentation.actionKind === "recover" &&
                              "border-destructive/30 bg-destructive/10 text-destructive",
                            presentation.actionKind !== "reply" &&
                              presentation.actionKind !== "recover" &&
                              "border-border/70 bg-muted/50 text-muted-foreground",
                          )}
                        >
                          {presentation.actionLabel}
                        </span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {dateFormatter.format(session._createTimeMs)}
                  </TableCell>
                  <TableCell className="text-right">
                    <SessionsRowActionsMenu
                      sessionId={id}
                      onDelete={() => onRequestDelete(id)}
                    />
                  </TableCell>
                </TableRow>
              )
            })}
          {paddingBottom > 0 && (
            <TableRow>
              <TableCell colSpan={6} style={{ height: `${paddingBottom}px` }} />
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
})
