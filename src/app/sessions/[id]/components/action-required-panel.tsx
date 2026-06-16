"use client"

import { MessageSquare, Send, ArrowRight, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

interface ActionRequiredPanelProps {
  sessionTitle?: string
  lastMessage?: string
  onReply?: () => void
  onApprove?: () => void
  canApprove?: boolean
  approvePending?: boolean
}

export function ActionRequiredPanel({
  sessionTitle,
  lastMessage,
  onReply,
  onApprove,
  canApprove,
  approvePending,
}: ActionRequiredPanelProps) {
  return (
    <Card className="border-amber-200 bg-amber-50/60 shadow-token-sm dark:border-amber-900/50 dark:bg-amber-950/25">
      <CardContent className="p-0">
        <div className="flex items-start gap-3 p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/40">
            <MessageSquare className="h-5 w-5 text-amber-700 dark:text-amber-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                  Action Required
                </h3>
                <p className="mt-0.5 text-xs text-amber-700/80 dark:text-amber-400/80">
                  Jules is waiting for your response to continue this session.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {canApprove && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-7 bg-amber-200 text-amber-900 hover:bg-amber-300 dark:bg-amber-800 dark:text-amber-200 dark:hover:bg-amber-700"
                    onClick={onApprove}
                    disabled={approvePending}
                  >
                    <Sparkles className="mr-1 h-3 w-3" />
                    {approvePending ? "Approving..." : "Approve Plan"}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 border-amber-300 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-300 dark:hover:bg-amber-900/40"
                  onClick={onReply}
                >
                  <Send className="mr-1 h-3 w-3" />
                  Reply
                </Button>
              </div>
            </div>
            {lastMessage && (
              <div className="mt-3 rounded-lg border border-amber-200/70 bg-white/60 p-3 dark:border-amber-800/40 dark:bg-amber-950/20">
                <p className="text-xs font-medium text-amber-700/80 dark:text-amber-400/60 uppercase tracking-wider mb-1">
                  Jules asks
                </p>
                <p className="text-sm text-foreground/85 line-clamp-3">
                  {lastMessage}
                </p>
                <Button
                  variant="link"
                  size="sm"
                  className="mt-1 h-auto p-0 text-xs text-amber-700 dark:text-amber-400"
                  onClick={onReply}
                >
                  Respond to unblock <ArrowRight className="ml-1 h-3 w-3" />
                </Button>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
