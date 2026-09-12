"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo } from "react"

import type { Workflow, WorkflowStep } from "@/lib/store"

export const DURABLE_WORKFLOWS_QUERY_KEY = ["automation", "workflows"] as const

const IMPORTED_IDS_KEY = "durable-workflow-imported-ids"

/** Step types the Prisma automation API accepts (see contracts/automation). */
export const DURABLE_STEP_TYPES = new Set([
  "create_session",
  "wait_state",
  "notify",
  "condition",
  "approval",
])

export type DurableWorkflowStepPayload = {
  id?: string
  type: string
  name?: string | null
  config?: Record<string, unknown>
  order?: number
  nextStepId?: string | null
  conditionTrueStepId?: string | null
  conditionFalseStepId?: string | null
  parallelGroupId?: string | null
  waitForAll?: boolean
}

export type DurableWorkflowPayload = {
  id: string
  name: string
  description: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
  steps: DurableWorkflowStepPayload[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function toRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {}
}

/** Map a serialized Prisma workflow onto the local Workflow shape. */
export function mapDurableWorkflow(payload: DurableWorkflowPayload): Workflow {
  const steps: WorkflowStep[] = [...(payload.steps ?? [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .filter((step) => DURABLE_STEP_TYPES.has(step.type))
    .map((step) => ({
      id: step.id ?? crypto.randomUUID(),
      name: step.name ?? undefined,
      type: step.type as WorkflowStep["type"],
      config: toRecord(step.config),
      nextStepId: step.nextStepId ?? undefined,
      conditionTrueStepId: step.conditionTrueStepId ?? undefined,
      conditionFalseStepId: step.conditionFalseStepId ?? undefined,
      parallelGroupId: step.parallelGroupId ?? undefined,
      waitForAll: step.waitForAll ?? undefined,
    }))
  return {
    id: payload.id,
    name: payload.name,
    description: payload.description ?? undefined,
    steps,
    createdAt: payload.createdAt,
    updatedAt: payload.updatedAt,
  }
}

/** Map a local workflow onto the automation create-request contract. */
export function localToCreatePayload(workflow: Workflow): {
  payload: {
    name: string
    description: string | null
    isActive: boolean
    steps: DurableWorkflowStepPayload[]
  }
  skippedSteps: number
} {
  let skippedSteps = 0
  const steps: DurableWorkflowStepPayload[] = []
  workflow.steps.forEach((step, index) => {
    if (!DURABLE_STEP_TYPES.has(step.type)) {
      skippedSteps += 1
      return
    }
    steps.push({
      id: step.id,
      type: step.type,
      name: step.name ?? null,
      config: step.config ?? {},
      order: index,
      nextStepId: step.nextStepId ?? null,
      conditionTrueStepId: step.conditionTrueStepId ?? null,
      conditionFalseStepId: step.conditionFalseStepId ?? null,
      parallelGroupId: step.parallelGroupId ?? null,
      waitForAll: step.waitForAll ?? false,
    })
  })
  return {
    payload: {
      name: workflow.name,
      description: workflow.description ?? null,
      isActive: true,
      steps,
    },
    skippedSteps,
  }
}

async function fetchDurableWorkflows(): Promise<Workflow[]> {
  const response = await fetch("/api/automation/workflows", {
    headers: { "Content-Type": "application/json" },
  })
  if (!response.ok) throw new Error(`Durable workflows unavailable (${response.status}).`)
  const data = (await response.json().catch(() => null)) as {
    workflows?: DurableWorkflowPayload[]
  } | null
  return (data?.workflows ?? []).map(mapDurableWorkflow)
}

function readImportedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(IMPORTED_IDS_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [])
  } catch {
    return new Set()
  }
}

function writeImportedIds(ids: Set<string>) {
  try {
    localStorage.setItem(IMPORTED_IDS_KEY, JSON.stringify([...ids]))
  } catch {
    // Storage is best-effort; a failed write only risks a duplicate import.
  }
}

export type ImportLocalResult = {
  imported: number
  skippedNoMappableSteps: number
  failed: number
}

async function postLocalWorkflow(workflow: Workflow): Promise<void> {
  const { payload } = localToCreatePayload(workflow)
  const response = await fetch("/api/automation/workflows", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error(`Import failed (${response.status}).`)
}

/**
 * Durable read + local→DB import for the workflows page (C21).
 * `localWorkflows` is the Zustand list; the hook never writes to the store.
 */
export function useDurableWorkflows(localWorkflows: Workflow[]) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: DURABLE_WORKFLOWS_QUERY_KEY,
    queryFn: fetchDurableWorkflows,
    staleTime: 30_000,
    retry: 1,
  })

  const durableWorkflows = useMemo(() => query.data ?? null, [query.data])
  const durableIds = useMemo(
    () => new Set((durableWorkflows ?? []).map((w) => w.id)),
    [durableWorkflows],
  )
  const pendingLocal = useMemo(() => {
    const imported = readImportedIds()
    return localWorkflows.filter((w) => !durableIds.has(w.id) && !imported.has(w.id))
  }, [localWorkflows, durableIds])

  const importMutation = useMutation({
    mutationFn: async (): Promise<ImportLocalResult> => {
      const importedIds = readImportedIds()
      const result: ImportLocalResult = { imported: 0, skippedNoMappableSteps: 0, failed: 0 }
      for (const workflow of pendingLocal) {
        const { payload } = localToCreatePayload(workflow)
        if (payload.steps.length === 0 && workflow.steps.length > 0) {
          result.skippedNoMappableSteps += 1
          continue
        }
        try {
          await postLocalWorkflow(workflow)
          result.imported += 1
          importedIds.add(workflow.id)
        } catch {
          result.failed += 1
        }
      }
      writeImportedIds(importedIds)
      return result
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: DURABLE_WORKFLOWS_QUERY_KEY })
    },
  })

  return {
    durableWorkflows,
    durableIds,
    pendingLocal,
    isLoading: query.isLoading,
    isError: query.isError,
    importLocal: () => importMutation.mutateAsync(),
    isImporting: importMutation.isPending,
  }
}
