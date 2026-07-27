"use client"

import Link from "next/link"
import * as React from "react"
import { useVirtualizer } from "@tanstack/react-virtual"

import { SessionStatus } from "@/components/session-status"
import { getSessionId } from "@/lib/jules-api"
import type { getSessionPresentation } from "@/lib/session-state"
import { cn } from "@/lib/utils"

import { dateFormatter } from "../sessions-constants"
import type { SearchableSession } from "./sessions-page-types"
import { SessionsRowActionsMenu } from "./sessions-row-actions-menu"

type SessionsMobileListProps = {
  sessions: SearchableSession[]
  getRepoLabel: (session: SearchableSession) => string
  onRequestDelete: (sessionId: string) => void
  getSessionPresentation: typeof getSessionPresentation
}

export const SessionsMobileList = React.memo(function SessionsMobileList({
  sessions,
  getRepoLabel,
  onRequestDelete,
  getSessionPresentation,
}: SessionsMobileListProps) {
  const parentRef = React.useRef<HTMLDivElement>(null)

  const rowVirtualizer = useVirtualizer({
    count: sessions.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 134, // Estimated height of a mobile session card
    gap: 12, // matches gap-3 (12px)
  })

  return (
    <div ref={parentRef} className="h-full overflow-auto p-1">
      <div
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
          width: "100%",
          position: "relative",
        }}
      >
        {rowVirtualizer.getVirtualItems().map((virtualRow) => {
          const session = sessions[virtualRow.index]
          const id = getSessionId(session)
          const presentation = getSessionPresentation(session.state)
          return (
            <div
              key={id}
              className={cn(
                "absolute top-0 left-0 w-full flex items-start gap-3 rounded-[1.5rem] border border-border/70 bg-background/80 p-4 shadow-token-sm transition-colors hover:bg-muted/35",
                presentation.actionKind === "reply" &&
                  "border-amber-300/70 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/15",
                presentation.actionKind === "recover" &&
                  "border-destructive/35 bg-destructive/5",
              )}
              style={{
                height: `${virtualRow.size}px`,
                transform: `translateY(${virtualRow.start}px)`,
              }}
            >
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="ui-label-caps inline-flex rounded-full border border-border/70 bg-muted/50 px-2.5 py-1 tracking-[0.14em] text-muted-foreground">
                    {getRepoLabel(session)}
                  </span>
                </div>
                <Link href={`/sessions/${id}`} className="hover:underline">
                  <p className="truncate text-sm font-medium">
                    {session.title || "Untitled Session"}
                  </p>
                </Link>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{session.prompt}</p>
                <div className="mt-2 flex items-center gap-2">
                  <SessionStatus state={session.state} />
                  <span className="text-[10px] text-muted-foreground">
                    {dateFormatter.format(Date.parse(session.createTime))}
                  </span>
                </div>
                {presentation.actionKind !== "none" ? (
                  <p
                    className={cn(
                      "mt-2 text-xs font-medium",
                      presentation.actionKind === "reply" && "text-amber-800 dark:text-amber-200",
                      presentation.actionKind === "recover" && "text-destructive",
                      presentation.actionKind !== "reply" &&
                        presentation.actionKind !== "recover" &&
                        "text-muted-foreground",
                    )}
                  >
                    {presentation.actionLabel}
                  </p>
                ) : null}
              </div>
              <SessionsRowActionsMenu
                sessionId={id}
                onDelete={() => onRequestDelete(id)}
                triggerClassName="h-11 w-11 shrink-0 rounded-xl"
              />
            </div>
          )
        })}
      </div>
    </div>
  )
})
