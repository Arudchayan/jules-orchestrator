"use client"

import { AlertCircle, RefreshCw, Copy, ExternalLink, ChevronDown, ChevronUp } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { type Activity } from "@/modules/jules-bridge"
import { toast } from "sonner"

interface FailureSummaryProps {
  activities: Activity[]
  sessionId: string
  onFollowUp?: (message: string) => void
}

export function FailureSummary({ activities, sessionId, onFollowUp }: FailureSummaryProps) {
  const [expanded, setExpanded] = useState(false)

  // Find the failure activity — the last activity that has sessionFailed
  let failureActivity = undefined
  for (let i = activities.length - 1; i >= 0; i--) {
    if (activities[i].sessionFailed) {
      failureActivity = activities[i]
      break
    }
  }

  if (!failureActivity?.sessionFailed) return null

  const reason = failureActivity.sessionFailed.reason

  const failureContext = `Session ${sessionId} failed:\n\n${reason}`

  const handleCopyContext = async () => {
    try {
      await navigator.clipboard.writeText(failureContext)
      toast.success("Failure context copied", { description: sessionId.substring(0, 12) + "…" })
    } catch {
      toast.error("Copy failed")
    }
  }

  const handleFollowUp = () => {
    onFollowUp?.(`Please follow up on this failure and suggest the smallest retry path:\n\n${reason}`)
  }

  return (
    <Card className="border-destructive/40 bg-destructive/5 shadow-token-sm">
      <CardContent className="p-0">
        {/* Status header — always visible */}
        <div className="flex items-start gap-3 p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-destructive/15">
            <AlertCircle className="h-5 w-5 text-destructive" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-destructive">Session Failed</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Jules was unable to complete this task.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 border-destructive/20 text-xs hover:bg-destructive/10"
                  asChild
                >
                  <a
                    href={`https://jules.arudchayan.com/sessions/new?retry=${sessionId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <RefreshCw className="mr-1 h-3 w-3" />
                    Retry
                  </a>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={handleFollowUp}
                  disabled={!onFollowUp}
                >
                  <ExternalLink className="mr-1 h-3 w-3" />
                  Follow-up
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={handleCopyContext}
                >
                  <Copy className="mr-1 h-3 w-3" />
                  Copy context
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground"
                  onClick={() => setExpanded(!expanded)}
                  aria-expanded={expanded}
                >
                  {expanded ? (
                    <>
                      Hide details <ChevronUp className="ml-1 h-3 w-3" />
                    </>
                  ) : (
                    <>
                      Details <ChevronDown className="ml-1 h-3 w-3" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Expandable error details */}
        {expanded && (
          <div className="border-t border-destructive/20 px-4 pb-4 pt-3">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Failure reason
              </p>
              <div className="rounded-lg bg-destructive/5 border border-destructive/20 p-3">
                <p className="text-sm text-foreground/90 font-mono whitespace-pre-wrap">
                  {reason}
                </p>
              </div>
              {activities.length > 0 && (
                <details className="group">
                  <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground transition-colors py-1 list-none flex items-center gap-1">
                    <ChevronDown className="h-3 w-3 transition-transform group-open:rotate-180" />
                    Activity timeline ({activities.length} events)
                  </summary>
                  <div className="mt-2 max-h-32 overflow-y-auto space-y-1">
                    {activities.map((a, i) => (
                      <div
                        key={a.id}
                        className="flex items-center gap-2 rounded px-2 py-1 text-[10px] font-mono text-muted-foreground hover:bg-muted/50"
                      >
                        <span className="shrink-0 w-6 text-right opacity-50">{i + 1}</span>
                        <span className="w-16 shrink-0">
                          {new Date(a.createTime).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <span className="truncate">
                          {a.description ||
                            a.agentMessaged?.agentMessage?.slice(0, 60) ||
                            a.sessionFailed?.reason?.slice(0, 60) ||
                            a.originator}
                        </span>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
