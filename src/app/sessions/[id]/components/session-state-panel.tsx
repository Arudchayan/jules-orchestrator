"use client"

import { AlertTriangle, CheckCircle2, Copy, ExternalLink, MessageSquareWarning, PlusCircle } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { getSessionPresentation } from "@/lib/session-state"
import type { Activity, Session } from "@/modules/jules-bridge"

function getLatestFailureReason(activities: Activity[]) {
  for (let index = activities.length - 1; index >= 0; index -= 1) {
    const reason = activities[index]?.sessionFailed?.reason?.trim()
    if (reason) return reason
  }
  return "Jules was unable to complete the task."
}

function getLatestAgentMessage(activities: Activity[]) {
  for (let index = activities.length - 1; index >= 0; index -= 1) {
    const message = activities[index]?.agentMessaged?.agentMessage?.trim()
    if (message) return message
  }
  return "Jules is waiting for your feedback before continuing."
}

async function copyText(value: string, successMessage: string) {
  try {
    await navigator.clipboard.writeText(value)
    toast.success(successMessage)
  } catch {
    toast.error("Copy failed", { description: "Unable to copy to clipboard." })
  }
}

type SessionStatePanelProps = {
  session: Session
  activities: Activity[]
}

export function SessionStatePanel({ session, activities }: SessionStatePanelProps) {
  const presentation = getSessionPresentation(session.state)
  const title = session.title || "Untitled Session"

  if (presentation.actionKind === "recover") {
    const reason = getLatestFailureReason(activities)
    const context = [
      `Failed Jules session: ${title}`,
      `Status: ${presentation.label}`,
      `Failure: ${reason}`,
      session.url ? `Jules URL: ${session.url}` : "",
    ].filter(Boolean).join("\n")

    return (
      <Card className="border-destructive/45 bg-destructive/10 shadow-token-sm">
        <CardContent className="grid gap-4 p-4 md:grid-cols-[1fr_auto] md:items-start md:p-5">
          <div className="min-w-0 space-y-2">
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="text-lg font-semibold">Failure needs review</h2>
            </div>
            <p className="text-sm text-foreground">{reason}</p>
            <p className="text-sm text-muted-foreground">
              Start here before digging through the activity timeline.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 md:justify-end">
            <Button variant="destructive" size="sm" onClick={() => void copyText(context, "Failure context copied")}>
              <Copy className="mr-2 h-4 w-4" />
              Copy failure context
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/sessions/new">
                <PlusCircle className="mr-2 h-4 w-4" />
                Create follow-up
              </Link>
            </Button>
            {session.url ? (
              <Button variant="outline" size="sm" asChild>
                <a href={session.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open in Jules
                </a>
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (presentation.actionKind === "reply" || presentation.actionKind === "approve") {
    const latestMessage = getLatestAgentMessage(activities)

    return (
      <Card className="border-amber-300/70 bg-amber-50 text-amber-950 shadow-token-sm dark:border-amber-900/70 dark:bg-amber-950/25 dark:text-amber-100">
        <CardContent className="grid gap-4 p-4 md:grid-cols-[1fr_auto] md:items-start md:p-5">
          <div className="min-w-0 space-y-2">
            <div className="flex items-center gap-2">
              <MessageSquareWarning className="h-5 w-5" />
              <h2 className="text-lg font-semibold">
                {presentation.actionKind === "approve" ? "Plan approval required" : "Your feedback is required"}
              </h2>
            </div>
            <p className="line-clamp-4 text-sm">{latestMessage}</p>
            <p className="text-sm opacity-80">
              Respond in the composer below to continue this session.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 md:justify-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                document.getElementById("session-chat-composer")?.focus()
              }}
            >
              <MessageSquareWarning className="mr-2 h-4 w-4" />
              Reply to continue
            </Button>
            {session.url ? (
              <Button variant="outline" size="sm" asChild>
                <a href={session.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open in Jules
                </a>
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (presentation.actionKind === "review") {
    return (
      <Card className="border-emerald-300/70 bg-emerald-50 text-emerald-950 shadow-token-sm dark:border-emerald-900/70 dark:bg-emerald-950/25 dark:text-emerald-100">
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between md:p-5">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5" />
              <h2 className="text-lg font-semibold">Session completed</h2>
            </div>
            <p className="text-sm opacity-80">
              Review the pull request output and activity summary, then create a follow-up if more work is needed.
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/sessions/new">
              <PlusCircle className="mr-2 h-4 w-4" />
              Create follow-up
            </Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return null
}
