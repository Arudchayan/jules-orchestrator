"use client"

import Link from "next/link"
import * as React from "react"

import { SessionStatus } from "@/components/session-status"
import { Button } from "@/components/ui/button"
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

type SessionsGroupedByRepoListProps = {
  groupedSessions: [string, SearchableSession[]][]
  onFilterByRepoLabel: (repoLabel: string) => void
  onRequestDelete: (sessionId: string) => void
  getSessionPresentation: typeof getSessionPresentation
}

export const SessionsGroupedByRepoList = React.memo(function SessionsGroupedByRepoList({
  groupedSessions,
  onFilterByRepoLabel,
  onRequestDelete,
  getSessionPresentation,
}: SessionsGroupedByRepoListProps) {
  return (
    <div className="flex flex-col gap-4 p-1 md:p-2">
      {groupedSessions.map(([repoLabel, sessionsForRepo]) => (
        <div
          key={repoLabel}
          className="overflow-hidden rounded-[1.5rem] border border-border/70 bg-background/80 shadow-token-sm"
        >
          <div className="flex items-center justify-between border-b border-border/70 px-4 py-4">
            <div>
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                {repoLabel}
              </h3>
              <p className="text-xs text-muted-foreground">
                {sessionsForRepo.length} session
                {sessionsForRepo.length === 1 ? "" : "s"}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="rounded-xl"
              onClick={() =>
                onFilterByRepoLabel(repoLabel === "Unknown repository" ? "" : repoLabel)
              }
            >
              Filter
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[100px]">ID</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessionsForRepo.map((session) => {
                const id = getSessionId(session)
                const presentation = getSessionPresentation(session.state)
                return (
                  <TableRow
                    key={id}
                    className={cn(
                      "border-border/70 transition-colors hover:bg-muted/30",
                      presentation.actionKind === "reply" &&
                        "bg-amber-50/55 hover:bg-amber-50/80 dark:bg-amber-950/10 dark:hover:bg-amber-950/20",
                      presentation.actionKind === "recover" &&
                        "bg-destructive/5 hover:bg-destructive/10",
                    )}
                  >
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {id.substring(0, 8)}
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex flex-col">
                        <Link href={`/sessions/${id}`} className="hover:underline">
                          <span className="block max-w-[300px] truncate">
                            {session.title || "Untitled Session"}
                          </span>
                        </Link>
                        <span className="block max-w-[300px] truncate text-xs text-muted-foreground">
                          {session.prompt}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1.5">
                        <SessionStatus state={session.state} />
                        <span className="text-[10px] font-medium text-muted-foreground">
                          {presentation.actionLabel}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {dateFormatter.format(Date.parse(session.createTime))}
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
            </TableBody>
          </Table>
        </div>
      ))}
    </div>
  )
})
