"use client"

import { useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Bot, ChevronDown, ChevronUp, FileText, Lightbulb, Sparkles } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { getJulesClient } from "@/lib/jules-api"
import { useIsMobile } from "@/hooks/use-mobile"

type AssistantPanelProps = {
  title?: string
  description?: string
  contextLabel?: string
  sessionId?: string
  sessionTitle?: string
  sessionState?: string
}

const QUICK_ACTIONS = [
  {
    key: "summarize",
    label: "Summarize",
    icon: FileText,
    buildPrompt: (sessionLabel: string) =>
      `Summarize ${sessionLabel} so far. Focus on progress, blockers, and next steps.`,
  },
  {
    key: "explain",
    label: "Explain",
    icon: Lightbulb,
    buildPrompt: (sessionLabel: string) =>
      `Explain the latest activity in ${sessionLabel} and the reasoning behind it.`,
  },
  {
    key: "suggest",
    label: "Suggest",
    icon: Sparkles,
    buildPrompt: (sessionLabel: string) =>
      `Suggest the best next actions for ${sessionLabel}, including priorities and risks.`,
  },
]

const formatSessionState = (state?: string) => {
  if (!state) return ""
  return state.toLowerCase().replace(/_/g, " ")
}

export function AssistantPanel({
  title = "Assistant",
  description = "Quick insights and actions powered by Jules.",
  contextLabel = "Context",
  sessionId,
  sessionTitle,
  sessionState,
}: AssistantPanelProps) {
  const client = getJulesClient()
  const queryClient = useQueryClient()
  const isMobile = useIsMobile()
  const [isOpen, setIsOpen] = useState(!isMobile)

  const sessionLabel = useMemo(() => {
    if (sessionTitle) return `the session \"${sessionTitle}\"`
    if (sessionId) return `the session ${sessionId}`
    return "this page"
  }, [sessionId, sessionTitle])

  const sendQuickAction = useMutation({
    mutationFn: async (prompt: string) => {
      if (!client || !sessionId) return
      const normalizedId = sessionId.startsWith("sessions/")
        ? sessionId
        : `sessions/${sessionId}`
      await client.sendMessage(normalizedId, prompt)
    },
    onSuccess: () => {
      if (!sessionId) return
      queryClient.invalidateQueries({ queryKey: ["activities", sessionId] })
      queryClient.invalidateQueries({ queryKey: ["session", sessionId] })
    },
  })

  const isActionDisabled = !client || !sessionId || sendQuickAction.isPending

  return (
    <Card className="border border-muted/70 bg-muted/30">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 md:p-6">
          <div className="flex items-center gap-2 md:gap-3 min-w-0">
            <div className="flex h-8 w-8 md:h-9 md:w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Bot className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-sm md:text-base">{title}</CardTitle>
              <p className="text-xs md:text-sm text-muted-foreground truncate">{description}</p>
            </div>
          </div>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Toggle assistant panel">
              {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{contextLabel}:</span>
              {sessionTitle ? (
                <span className="font-medium text-foreground">{sessionTitle}</span>
              ) : (
                <span>{sessionLabel}</span>
              )}
              {sessionState && (
                <Badge variant="secondary" className="capitalize">
                  {formatSessionState(sessionState)}
                </Badge>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {QUICK_ACTIONS.map((action) => (
                <Button
                  key={action.key}
                  variant="outline"
                  className="justify-start gap-2"
                  disabled={isActionDisabled}
                  onClick={() => sendQuickAction.mutate(action.buildPrompt(sessionLabel))}
                >
                  <action.icon className="h-4 w-4 text-primary" />
                  <span>{action.label}</span>
                </Button>
              ))}
            </div>
            {!sessionId && (
              <p className="text-xs text-muted-foreground">
                Open a session to enable assistant actions.
              </p>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}
