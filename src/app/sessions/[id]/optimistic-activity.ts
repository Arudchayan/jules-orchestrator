import { OPTIMISTIC_ACTIVITY_ID_PREFIX } from "@/lib/constants"
import type { Activity } from "@/lib/jules-api"

export type OptimisticStatus = "pending" | "error"

export type OptimisticMeta = {
  status: OptimisticStatus
  prompt: string
  errorMessage?: string
}

export function isOptimisticActivityId(id: string): boolean {
  return id.startsWith(OPTIMISTIC_ACTIVITY_ID_PREFIX)
}

export function createOptimisticActivity(prompt: string, sessionId: string): Activity {
  const id = `${OPTIMISTIC_ACTIVITY_ID_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const now = new Date().toISOString()
  return {
    name: `sessions/${sessionId}/activities/${id}`,
    id,
    originator: "user",
    description: prompt,
    createTime: now,
    userMessaged: { userMessage: prompt },
  }
}

/**
 * Reconcile a server activities page with local state.
 * - Upserts server activities (so mutable fields refresh even after load-more)
 * - Keeps older pages that aren't in the current server page when hasLoadedMore
 * - Always preserves pending/error optimistic bubbles (removed explicitly on send success)
 */
export function reconcileActivities(
  serverPage: Activity[],
  previous: Activity[],
  hasLoadedMore: boolean,
): Activity[] {
  const optimistic = previous.filter((a) => isOptimisticActivityId(a.id))

  if (!hasLoadedMore) {
    return [...serverPage, ...optimistic]
  }

  const nonOptimistic = previous.filter((a) => !isOptimisticActivityId(a.id))
  const previousIds = new Set<string>()
  for (const a of nonOptimistic) {
    previousIds.add(a.id)
  }

  const serverMap = new Map<string, Activity>()
  for (const s of serverPage) {
    serverMap.set(s.id, s)
  }

  const updated = nonOptimistic.map((a) => {
    const fromServer = serverMap.get(a.id)
    return fromServer ?? a
  })

  const brandNew = serverPage.filter((s) => !previousIds.has(s.id))
  return [...updated, ...brandNew, ...optimistic]
}

/** @deprecated Prefer reconcileActivities — kept for tests of the optimistic-keep contract. */
export function mergeActivitiesPreservingOptimistic(
  serverActivities: Activity[],
  previous: Activity[],
): Activity[] {
  return reconcileActivities(serverActivities, previous, false)
}

export function rebuildSeenIds(activities: Activity[]): Set<string> {
  return new Set(activities.map((a) => a.id))
}
