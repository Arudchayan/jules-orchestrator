"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

const TERMINAL_STATUSES = new Set(["completed", "failed", "cancelled"])

export function RunHistoryActions({
  workflowId,
  runId,
  status,
  approvalMessage,
}: {
  workflowId: string
  runId: string
  status: string
  approvalMessage?: string | null
}) {
  const [isPending, setIsPending] = useState(false)
  const router = useRouter()
  const canCancel = !TERMINAL_STATUSES.has(status)
  const canApprove = status === "paused"

  async function postAction(kind: "cancel" | "retry" | "approve" | "reject") {
    setIsPending(true)
    try {
      let suffix: "cancel" | "retry" | "approve"
      let body: string
      switch (kind) {
        case "cancel":
          suffix = "cancel"
          body = JSON.stringify({ reason: "Cancelled from run history" })
          break
        case "retry":
          suffix = "retry"
          body = "{}"
          break
        case "approve":
          suffix = "approve"
          body = JSON.stringify({ decision: "approve" })
          break
        case "reject":
          suffix = "approve"
          body = JSON.stringify({ decision: "reject", note: "Rejected from run history" })
          break
        default: {
          const _exhaustive: never = kind
          throw new Error(`Unhandled run action: ${_exhaustive}`)
        }
      }
      const response = await fetch(`/api/automation/workflows/${workflowId}/runs/${runId}/${suffix}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) {
        throw new Error(data.error ?? `Unable to ${kind} run.`)
      }
      let successMessage: string
      switch (kind) {
        case "cancel":
          successMessage = "Run cancelled"
          break
        case "retry":
          successMessage = "Run retried"
          break
        case "approve":
          successMessage = "Run approved; continuing"
          break
        case "reject":
          successMessage = "Run rejected"
          break
        default: {
          const _exhaustive: never = kind
          throw new Error(`Unhandled run action: ${_exhaustive}`)
        }
      }
      toast.success(successMessage)
      router.refresh()
    } catch (error) {
      let title: string
      switch (kind) {
        case "cancel":
          title = "Cancel failed"
          break
        case "retry":
          title = "Retry failed"
          break
        case "approve":
          title = "Approve failed"
          break
        case "reject":
          title = "Reject failed"
          break
        default: {
          const _exhaustive: never = kind
          throw new Error(`Unhandled run action: ${_exhaustive}`)
        }
      }
      toast.error(title, {
        description: error instanceof Error ? error.message : "Try again from run history.",
      })
    } finally {
      setIsPending(false)
    }
  }

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      {canApprove && approvalMessage ? (
        <p className="max-w-md text-right text-xs leading-5 text-muted-foreground">
          Waiting for approval: {approvalMessage}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        {canApprove ? (
          <>
            <Button
              type="button"
              size="sm"
              className="rounded-xl"
              onClick={() => void postAction("approve")}
              disabled={isPending}
            >
              <CheckCircle2 className="mr-2 h-3.5 w-3.5" />
              Approve & continue
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={() => void postAction("reject")}
              disabled={isPending}
            >
              <XCircle className="mr-2 h-3.5 w-3.5" />
              Reject
            </Button>
          </>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => void postAction("retry")}
          disabled={isPending}
        >
          <RotateCcw className="mr-2 h-3.5 w-3.5" />
          Retry
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => void postAction("cancel")}
          disabled={isPending || !canCancel}
        >
          <XCircle className="mr-2 h-3.5 w-3.5" />
          Cancel
        </Button>
      </div>
    </div>
  )
}
