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

import { dateFormatter } from "../sessions-constants"
import type { SearchableSession } from "./sessions-page-types"
import { SessionsRowActionsMenu } from "./sessions-row-actions-menu"

type SessionsDesktopTableProps = {
  sessions: SearchableSession[]
  getRepoLabel: (session: SearchableSession) => string
  onRequestDelete: (sessionId: string) => void
}

export const SessionsDesktopTable = React.memo(function SessionsDesktopTable({
  sessions,
  getRepoLabel,
  onRequestDelete,
}: SessionsDesktopTableProps) {
  const parentRef = React.useRef<HTMLDivElement>(null)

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
            return (
              <TableRow
                key={id}
                aria-label={rowLabel}
                className="border-border/70 transition-colors cursor-pointer hover:bg-muted/50"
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
                      <span className="block max-w-[300px] truncate font-semibold text-foreground">
                        {session.title || "Untitled Session"}
                      </span>
                      <span className="block max-w-[300px] truncate text-xs text-muted-foreground">
                        {session.prompt}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {getRepoLabel(session)}
                  </TableCell>
                  <TableCell>
                    <SessionStatus state={session.state} />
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
