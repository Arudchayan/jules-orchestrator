"use client"

import { AlertCircle } from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useParams } from "next/navigation"
import * as React from "react"

import { ChatFeed } from "./components/chat-feed"
import { MiniTimeline } from "./components/mini-timeline"
import { PullRequestOutputs } from "./components/pr-outputs"
import { SessionHeader } from "./components/session-header"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useSessionDetail } from "./hooks/use-session-detail"
import { TooltipProvider } from "@/components/ui/tooltip"

function AssistantPanelFallback() {
  return (
    <Card className="border-dashed bg-card/60">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-20" />
        </div>
        <Skeleton className="h-3 w-full max-w-md" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </CardContent>
    </Card>
  )
}

function ChatInputFallback() {
  return (
    <div className="border-t bg-background px-3 py-3 md:px-4 lg:px-6">
      <Skeleton className="h-12 w-full rounded-xl" />
    </div>
  )
}

function ActivityDetailFallback() {
  return (
    <div className="space-y-3 py-8" aria-busy="true" aria-label="Loading activity">
      <Skeleton className="h-5 w-[75%]" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-32 w-full rounded-lg" />
    </div>
  )
}

const AssistantPanel = dynamic(
  () => import("@/components/assistant-panel").then((module) => module.AssistantPanel),
  { ssr: false, loading: () => <AssistantPanelFallback /> }
)

const ChatInput = dynamic(
  () => import("./components/chat-input").then((module) => module.ChatInput),
  { ssr: false, loading: () => <ChatInputFallback /> }
)

const ActivityDetail = dynamic(
  () => import("./components/activity-detail").then((module) => module.ActivityDetail),
  { ssr: false, loading: () => <ActivityDetailFallback /> }
)

export default function SessionDetailPage() {
  const params = useParams()
  const sessionId = params.id as string

  const {
    session,
    sessionLoading,
    sessionIsError,
    refetchSession,
    activityDetail,
    activityLoading,
    activities,
    isLoadingMore,
    handleLoadMore,
    hasMore,
    message,
    setMessage,
    sendMessage,
    sendPending,
    approvePlan,
    approvePending,
    pauseMutation,
    resumeMutation,
    deleteMutation,
    selectedActivityId,
    setSelectedActivityId,
    isDeleteModalOpen,
    setIsDeleteModalOpen,
    needsApproval,
    isPaused,
    isActive,
    outputs,
    handleTimelineJump,
    isFetching,
  } = useSessionDetail(sessionId)

  if (sessionLoading) {
    return (
      <div
        className="mx-auto max-w-6xl space-y-6 px-4 py-8"
        aria-busy="true"
        aria-label="Loading session"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-72" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-24 rounded-xl" />
            <Skeleton className="h-10 w-24 rounded-xl" />
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,320px)]">
          <div className="space-y-4">
            <Skeleton className="min-h-[280px] w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
          <Skeleton className="hidden min-h-[320px] w-full rounded-xl lg:block" />
        </div>
      </div>
    )
  }

  if (sessionIsError || !session) {
    return (
      <div className="max-w-2xl mx-auto py-20 px-6">
        <Card className="border-destructive/50 bg-destructive/10">
          <CardHeader>
            <CardTitle className="text-destructive flex items-center gap-2">
                <AlertCircle className="h-5 w-5" />
                Connection Interrupted
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              The secure connection to the Jules Orchestrator was lost. This can happen if the API key is invalid or the session has expired.
            </p>
            <div className="flex gap-3">
              <Button onClick={() => refetchSession()}>Reconnect</Button>
              <Button asChild variant="ghost">
                <Link href="/sessions">Sessions</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-7.5rem)] md:h-[calc(100vh-4rem)] -m-3 md:-m-4 lg:-m-6 overflow-hidden">
      {/* Context Header */}
      <div className="p-3 md:p-4 lg:p-6 pb-3 md:pb-4 border-b bg-background z-20">
        <SessionHeader
          session={session}
          isPaused={isPaused}
          canPause={isActive}
          onPause={() => pauseMutation.mutate()}
          onResume={() => resumeMutation.mutate()}
          onDelete={() => setIsDeleteModalOpen(true)}
          pausePending={pauseMutation.isPending}
          resumePending={resumeMutation.isPending}
        />
      </div>

      {(isFetching || sessionIsError) && (
        <div className="px-3 md:px-4 lg:px-6 pb-2">
          <div className={cn(
            "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
            sessionIsError 
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "bg-muted/60 text-muted-foreground"
          )}>
            {sessionIsError ? (
              <>
                <AlertCircle className="h-3 w-3" />
                Refresh failed — reconnecting…
              </>
            ) : (
              <>
                <Spinner className="h-3 w-3" />
                Refreshing session data…
              </>
            )}
          </div>
        </div>
      )}

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-h-0 relative">
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* Chat Column */}
          <div className="flex-1 flex flex-col min-w-0 border-r border-border/50 relative">
            <ChatFeed
              activities={activities}
              isLoadingMore={isLoadingMore}
              hasMore={hasMore}
              onLoadMore={handleLoadMore}
              onApprovePlan={approvePlan}
              approvePending={approvePending}
              canApprove={needsApproval}
              onActivityClick={setSelectedActivityId}
            />

            <ChatInput
              value={message}
              onChange={setMessage}
              onSend={sendMessage}
              isPending={sendPending}
              disabled={!isActive || isPaused}
            />
          </div>

          {/* Activity/Inspector Column */}
          <div className="hidden w-[350px] flex-col overflow-y-auto bg-muted/30 p-4 lg:flex xl:w-[400px]">
            <MiniTimeline activities={activities} onJump={handleTimelineJump} />

            <div className="mt-6 space-y-6">
                {outputs.length > 0 && (
                    <PullRequestOutputs outputs={outputs} />
                )}

              <AssistantPanel session={session} />

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Activity Inspector
                </h4>
                {selectedActivityId ? (
                  <Card className="bg-background/60 backdrop-blur-sm">
                    <CardContent className="p-0">
                      {activityLoading ? (
                        <div className="p-6">
                          <ActivityDetailFallback />
                        </div>
                      ) : activityDetail ? (
                        <ActivityDetail activity={activityDetail} />
                      ) : (
                        <div className="p-6 text-center text-sm text-muted-foreground">
                          Failed to load detail
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ) : (
                  <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-border/50 text-center text-xs text-muted-foreground">
                    Select an event to inspect artifacts
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Terminate Session?</DialogTitle>
            <DialogDescription>
              This will permanently delete this coding session and all its activity history. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Terminating..." : "Terminate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
