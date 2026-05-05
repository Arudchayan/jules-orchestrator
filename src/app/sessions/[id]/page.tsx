"use client"

import { AlertCircle } from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useParams } from "next/navigation"

import { ActivityDialog } from "./components/activity-dialog"
import { ChatFeed } from "./components/chat-feed"
import { DeleteDialog } from "./components/delete-dialog"
import { MiniTimeline } from "./components/mini-timeline"
import { PullRequestOutputs } from "./components/pr-outputs"
import { SessionHeader } from "./components/session-header"
import { useSessionDetail } from "./hooks/use-session-detail"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

const AssistantPanel = dynamic(
  () => import("@/components/assistant-panel").then((module) => module.AssistantPanel),
  { ssr: false }
)

const ChatInput = dynamic(
  () => import("./components/chat-input").then((module) => module.ChatInput),
  { ssr: false }
)

function SessionDetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8" aria-busy="true" aria-label="Loading session">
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

function SessionDetailError({ onRetry }: { onRetry: () => void }) {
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
            The secure connection to the Jules Orchestrator was lost. This can happen if the API key
            is invalid or the session has expired.
          </p>
          <div className="flex gap-3">
            <Button onClick={onRetry}>Reconnect</Button>
            <Button asChild variant="ghost">
              <Link href="/sessions">Sessions</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function SessionDetailPage() {
  const params = useParams()
  const sessionId = params.id as string
  const {
    session, sessionLoading, sessionIsError, refetchSession,
    activityDetail, activityLoading,
    activities, nextPageToken, isLoadingMore, handleLoadMore,
    message, setMessage, sendMessage, sendPending,
    approvePlan, approvePending,
    pauseMutation, resumeMutation, deleteMutation,
    selectedActivityId, setSelectedActivityId,
    isDeleteModalOpen, setIsDeleteModalOpen,
    needsApproval, isPaused, isActive, outputs, handleTimelineJump,
  } = useSessionDetail(sessionId)

  if (sessionLoading) return <SessionDetailSkeleton />
  if (sessionIsError || !session) return <SessionDetailError onRetry={() => refetchSession()} />

  return (
    <div className="flex flex-col h-[calc(100dvh-7.5rem)] md:h-[calc(100vh-4rem)] -m-3 md:-m-4 lg:-m-6 overflow-hidden">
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
      <div className="flex-1 flex flex-col min-h-0 relative">
        <div className="px-3 md:px-4 lg:px-6 pt-3 md:pt-4">
          <AssistantPanel
            title="Assistant"
            description="Summarize, explain, or suggest next steps."
            contextLabel="Session"
            sessionId={sessionId}
            sessionTitle={session.title}
            sessionState={session.state}
          />
        </div>
        {outputs.length > 0 && (
          <div className="px-3 md:px-4 lg:px-6 pt-3 md:pt-4">
            <PullRequestOutputs outputs={outputs} />
          </div>
        )}
        <MiniTimeline activities={activities} onJump={handleTimelineJump} />
        <ChatFeed
          activities={activities}
          isLoadingMore={isLoadingMore}
          hasMore={!!nextPageToken}
          onLoadMore={handleLoadMore}
          onApprovePlan={approvePlan}
          approvePending={approvePending}
          canApprove={needsApproval}
          onActivityClick={setSelectedActivityId}
        />
        {isActive && (
          <ChatInput
            value={message}
            onChange={setMessage}
            onSend={sendMessage}
            isPending={sendPending}
          />
        )}
      </div>
      <ActivityDialog
        selectedActivityId={selectedActivityId}
        onClose={() => setSelectedActivityId(null)}
        activityDetail={activityDetail}
        activityLoading={activityLoading}
      />
      <DeleteDialog
        open={isDeleteModalOpen}
        onOpenChange={setIsDeleteModalOpen}
        onConfirm={() => {
          deleteMutation.mutate()
          setIsDeleteModalOpen(false)
        }}
      />
    </div>
  )
}
