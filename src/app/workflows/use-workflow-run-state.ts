import { useCallback, useMemo, useState } from "react"
import { type Workflow } from "@/lib/store"
import type { WorkflowRunState } from "./workflow-card"
import { workflowsTimeFormatter } from "./workflows-page-utils"

type RunWorkflowResult = { sessionIds: string[]; skippedSteps: string[] }
type RunWorkflowFn = (workflowId: string) => Promise<RunWorkflowResult>

export function useWorkflowRunState(runWorkflow: RunWorkflowFn) {
  const [runStateByWorkflowId, setRunStateByWorkflowId] = useState<Record<string, WorkflowRunState>>({})
  const [runStatuses, setRunStatuses] = useState<
    Record<string, { state: "idle" | "running" | "success" | "error"; message?: string }>
  >({})
  const [simulatedOutputByWorkflowId, setSimulatedOutputByWorkflowId] = useState<
    Record<string, { lines: string[]; finishedAt: string }>
  >({})

  const handleRunWorkflow = useCallback(async (workflowId: string) => {
    setRunStateByWorkflowId((prev) => ({ ...prev, [workflowId]: { status: "running" } }))
    setRunStatuses((prev) => ({ ...prev, [workflowId]: { state: "running", message: "Starting workflow..." } }))
    try {
      const result = await runWorkflow(workflowId)
      const baseMessage = `Started ${result.sessionIds.length} session${result.sessionIds.length === 1 ? "" : "s"}.`
      const skippedMessage = result.skippedSteps.length > 0
        ? ` Skipped ${result.skippedSteps.length} step${result.skippedSteps.length === 1 ? "" : "s"}.`
        : ""
      setRunStateByWorkflowId((prev) => ({
        ...prev,
        [workflowId]: { status: "success", lastRunAt: new Date().toISOString(), lastSessionId: result.sessionIds[result.sessionIds.length - 1] },
      }))
      setRunStatuses((prev) => ({ ...prev, [workflowId]: { state: "success", message: `${baseMessage}${skippedMessage}` } }))
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to run workflow."
      setRunStateByWorkflowId((prev) => ({
        ...prev,
        [workflowId]: { status: "error", lastRunAt: new Date().toISOString(), error: message },
      }))
      setRunStatuses((prev) => ({ ...prev, [workflowId]: { state: "error", message } }))
    }
  }, [runWorkflow])

  const handleSimulateWorkflow = useCallback((workflow: Workflow) => {
    const now = new Date()
    const formattedTime = workflowsTimeFormatter.format(now)
    const lines = workflow.steps.length > 0
      ? workflow.steps.map((step, index) => `[${formattedTime}] Step ${index + 1}: ${step.type.replace(/_/g, " ")} ✓`)
      : [`[${formattedTime}] No steps defined. Nothing to simulate.`]
    setRunStateByWorkflowId((prev) => ({
      ...prev,
      [workflow.id]: { status: "success", lastRunAt: now.toISOString(), lastNotification: "Simulation complete" },
    }))
    setRunStatuses((prev) => ({
      ...prev,
      [workflow.id]: { state: "success", message: `Simulation finished. ${workflow.steps.length} step${workflow.steps.length === 1 ? "" : "s"} processed.` },
    }))
    setSimulatedOutputByWorkflowId((prev) => ({
      ...prev,
      [workflow.id]: { lines, finishedAt: now.toISOString() },
    }))
  }, [])

  const runningWorkflowCount = useMemo(
    () => Object.values(runStatuses).filter((s) => s.state === "running").length,
    [runStatuses]
  )

  return {
    runStateByWorkflowId,
    runStatuses,
    simulatedOutputByWorkflowId,
    handleRunWorkflow,
    handleSimulateWorkflow,
    runningWorkflowCount,
  }
}
