"use client"

import { useState } from "react"
import { RotateCcw, XCircle } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

const TERMINAL_STATUSES = new Set(["completed", "failed", "cancelled"])

export function RunHistoryActions({
  workflowId,
  runId,
  status,
}: {
  workflowId: string
  runId: string
  status: string
}) {
  const [isPending, setIsPending] = useState(false)
  const canCancel = !TERMINAL_STATUSES.has(status)

  async function postAction(kind: "cancel" | "retry") {
    setIsPending(true)
    try {
      const suffix = kind === "cancel" ? "cancel" : "retry"
      const response = await fetch(`/api/automation/workflows/${workflowId}/runs/${runId}/${suffix}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: kind === "cancel" ? JSON.stringify({ reason: "Cancelled from run history" }) : "{}",
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) {
        throw new Error(data.error ?? `Unable to ${kind} run.`)
      }
      toast.success(kind === "cancel" ? "Run cancelled" : "Run retried")
      window.location.reload()
    } catch (error) {
      toast.error(kind === "cancel" ? "Cancel failed" : "Retry failed", {
        description: error instanceof Error ? error.message : "Try again from run history.",
      })
    } finally {
      setIsPending(false)
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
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
  )
}
