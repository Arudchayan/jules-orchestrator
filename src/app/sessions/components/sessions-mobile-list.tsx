"use client"

import Link from "next/link"

import { SessionStatus } from "@/components/session-status"
import { getSessionId } from "@/lib/jules-api"

import { dateFormatter } from "../sessions-constants"
import type { SearchableSession } from "./sessions-page-types"
import { SessionsRowActionsMenu } from "./sessions-row-actions-menu"

type SessionsMobileListProps = {
  sessions: SearchableSession[]
  getRepoLabel: (session: SearchableSession) => string
  onRequestDelete: (sessionId: string) => void
}

export function SessionsMobileList({
  sessions,
  getRepoLabel,
  onRequestDelete,
}: SessionsMobileListProps) {
  return (
    <div className="flex flex-col gap-3 p-1">
      {sessions.map((session) => {
        const id = getSessionId(session)
        return (
          <div
            key={id}
            className="flex items-start gap-3 rounded-[1.5rem] border border-border/70 bg-background/80 p-4 shadow-sm shadow-black/5 transition-colors hover:bg-muted/35"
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
                  {dateFormatter.format(session._createTimeMs)}
                </span>
              </div>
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
  )
}
