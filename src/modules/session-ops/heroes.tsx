"use client"

import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  GitPullRequest,
  MessageSquare,
  PlusCircle,
  RefreshCw,
  Sparkles,
} from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { getSessionId, type Session } from "@/modules/jules-bridge"
import { classifyFailure } from "@/modules/telemetry/failure-taxonomy"

interface SessionOpsHeroProps {
  session: Session
  latestQuestion?: string
  failReason?: string
  prUrl?: string
  approvePending?: boolean
  onApprove?: () => void
  onReply?: () => void
}

interface HeroShellProps {
  tone: "amber" | "destructive" | "emerald"
  icon: ReactNode
  eyebrow: string
  title: string
  description: string
  detail?: string
  meta?: ReactNode
  actions: ReactNode
}

const toneClasses: Record<HeroShellProps["tone"], string> = {
  amber: "border-amber-300/70 bg-amber-50 text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/25 dark:text-amber-100",
  destructive: "border-destructive/45 bg-destructive/10 text-foreground",
  emerald: "border-emerald-300/70 bg-emerald-50 text-emerald-950 dark:border-emerald-900/70 dark:bg-emerald-950/25 dark:text-emerald-100",
}

const iconToneClasses: Record<HeroShellProps["tone"], string> = {
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300",
  destructive: "bg-destructive/15 text-destructive",
  emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
}

function HeroShell({
  tone,
  icon,
  eyebrow,
  title,
  description,
  detail,
  meta,
  actions,
}: HeroShellProps) {
  return (
    <Card className={`${toneClasses[tone]} shadow-token-sm`}>
      <CardContent className="grid gap-4 p-5 md:grid-cols-[1fr_auto] md:items-center">
        <div className="flex min-w-0 gap-4">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconToneClasses[tone]}`}
          >
            {icon}
          </div>
          <div className="min-w-0 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] opacity-70">
              {eyebrow}
            </p>
            <div className="space-y-1">
              <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
              <p className="text-sm opacity-85">{description}</p>
            </div>
            {detail ? (
              <p className="line-clamp-3 rounded-lg border border-current/15 bg-background/45 p-3 text-sm">
                {detail}
              </p>
            ) : null}
            {meta}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 md:justify-end">{actions}</div>
      </CardContent>
    </Card>
  )
}

function retryUrl(session: Session) {
  return `https://jules.arudchayan.com/sessions/new?retry=${encodeURIComponent(getSessionId(session))}`
}

export function NeedsFeedbackHero({
  session,
  latestQuestion,
  onReply,
}: SessionOpsHeroProps) {
  return (
    <HeroShell
      tone="amber"
      icon={<MessageSquare className="h-6 w-6" />}
      eyebrow={session.title || "Session needs input"}
      title="Jules needs your feedback"
      description="Reply in the composer to unblock the next step."
      detail={latestQuestion}
      actions={
        <>
          <Button type="button" onClick={onReply}>
            <MessageSquare className="mr-2 h-4 w-4" />
            Reply to Jules
          </Button>
          {session.url ? (
            <Button variant="outline" asChild>
              <a href={session.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                Open in Jules
              </a>
            </Button>
          ) : null}
        </>
      }
    />
  )
}

export function PlanApprovalHero({
  session,
  latestQuestion,
  approvePending,
  onApprove,
  onReply,
}: SessionOpsHeroProps) {
  return (
    <HeroShell
      tone="amber"
      icon={<Sparkles className="h-6 w-6" />}
      eyebrow={session.title || "Plan waiting"}
      title="Approve the plan to start work"
      description="Jules is paused until you approve the proposed plan or request changes."
      detail={latestQuestion}
      actions={
        <>
          <Button type="button" onClick={onApprove} disabled={approvePending}>
            <Sparkles className="mr-2 h-4 w-4" />
            {approvePending ? "Approving..." : "Approve Plan"}
          </Button>
          <Button type="button" variant="outline" onClick={onReply}>
            <MessageSquare className="mr-2 h-4 w-4" />
            Reply with changes
          </Button>
        </>
      }
    />
  )
}

export function FailedHero({ session, failReason }: SessionOpsHeroProps) {
  const failureCategory = classifyFailure(failReason ?? "")

  return (
    <HeroShell
      tone="destructive"
      icon={<AlertTriangle className="h-6 w-6" />}
      eyebrow={session.title || "Run stopped"}
      title="Session failed"
      description="Review the failure, then retry or open the Jules run for more context."
      detail={failReason}
      meta={
        <p className="text-xs font-semibold uppercase tracking-[0.16em] opacity-75">
          Taxonomy: {failureCategory}
        </p>
      }
      actions={
        <>
          <Button variant="destructive" asChild>
            <a href={retryUrl(session)} target="_blank" rel="noopener noreferrer">
              <RefreshCw className="mr-2 h-4 w-4" />
              Retry Session
            </a>
          </Button>
          {session.url ? (
            <Button variant="outline" asChild>
              <a href={session.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                Open in Jules
              </a>
            </Button>
          ) : null}
        </>
      }
    />
  )
}

export function CompletedHero({ session, prUrl }: SessionOpsHeroProps) {
  const hasPullRequest = Boolean(prUrl)

  return (
    <HeroShell
      tone="emerald"
      icon={
        hasPullRequest ? (
          <GitPullRequest className="h-6 w-6" />
        ) : (
          <CheckCircle2 className="h-6 w-6" />
        )
      }
      eyebrow={session.title || "Ready for review"}
      title="Session completed"
      description={
        hasPullRequest
          ? "The pull request is ready for review."
          : "Jules finished this session. Review the activity and outputs below."
      }
      actions={
        <>
          {hasPullRequest ? (
            <>
              <Button asChild>
                <a href={prUrl} target="_blank" rel="noopener noreferrer">
                  <GitPullRequest className="mr-2 h-4 w-4" />
                  Open Pull Request
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a href={`${prUrl}/files`} target="_blank" rel="noopener noreferrer">
                  Diff peek
                </a>
              </Button>
            </>
          ) : session.url ? (
            <Button asChild>
              <a href={session.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                Open in Jules
              </a>
            </Button>
          ) : null}
          <Button variant="outline" asChild>
            <Link href="/sessions/new">
              <PlusCircle className="mr-2 h-4 w-4" />
              Create follow-up
            </Link>
          </Button>
        </>
      }
    />
  )
}
