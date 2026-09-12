"use client"

import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { JULES_SESSIONS_CATALOG_QUERY_KEY } from "@/hooks/use-jules-sessions-catalog"

export type InboxSyncStreamEvent = {
  type: "sync"
  lastSuccessAt: string
}

export type InboxTransitionStreamEvent = {
  type: "transition"
  id: string
  julesSessionId: string
  fromState: string | null
  toState: string
  observedAt: string
}

export type InboxStreamEvent = InboxSyncStreamEvent | InboxTransitionStreamEvent

export type UseInboxStreamOptions = {
  enabled?: boolean
  onEvent?: (event: InboxStreamEvent) => void
  queryKey?: readonly unknown[]
}

/** Cap for remembered transition ids (bounds memory on long-lived streams). */
export const MAX_SEEN_TRANSITION_IDS = 200

/**
 * Dedupe helper for SSE ticks: returns true when `id` was already seen (caller
 * should skip it), otherwise records it and returns false. Evicts the oldest
 * entry once `maxSize` is exceeded. Exported for unit tests.
 */
export function trackSeenEventId(
  seen: Set<string>,
  id: string,
  maxSize: number = MAX_SEEN_TRANSITION_IDS,
): boolean {
  if (seen.has(id)) return true
  seen.add(id)
  if (seen.size > maxSize) {
    const oldest = seen.values().next().value
    if (oldest !== undefined) seen.delete(oldest)
  }
  return false
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function parseSyncEvent(event: MessageEvent<string>): InboxSyncStreamEvent | null {
  try {
    const data = JSON.parse(event.data) as unknown
    if (!isRecord(data)) return null
    if (typeof data.lastSuccessAt !== "string" || !data.lastSuccessAt) {
      return null
    }

    return {
      type: "sync",
      lastSuccessAt: data.lastSuccessAt,
    }
  } catch {
    return null
  }
}

function parseTransitionEvent(event: MessageEvent<string>): InboxTransitionStreamEvent | null {
  try {
    const data = JSON.parse(event.data) as unknown
    if (!isRecord(data)) return null
    if (
      typeof data.id !== "string" ||
      typeof data.julesSessionId !== "string" ||
      typeof data.toState !== "string" ||
      typeof data.observedAt !== "string"
    ) {
      return null
    }

    return {
      type: "transition",
      id: data.id,
      julesSessionId: data.julesSessionId,
      fromState: typeof data.fromState === "string" ? data.fromState : null,
      toState: data.toState,
      observedAt: data.observedAt,
    }
  } catch {
    return null
  }
}

export function useInboxStream({
  enabled = true,
  onEvent,
  queryKey = JULES_SESSIONS_CATALOG_QUERY_KEY,
}: UseInboxStreamOptions = {}) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!enabled || typeof EventSource === "undefined") return

    // NOTE: Last-Event-ID resume needs no manual wiring: the server emits
    // `id:` on every sync/transition event, so the browser automatically sends
    // `Last-Event-ID` on reconnect and the server replays from that cursor.
    // The dedupe below additionally guards against replayed duplicates.
    const source = new EventSource("/api/inbox/stream", { withCredentials: true })
    let lastSyncId: string | null = null
    const seenTransitionIds = new Set<string>()

    const handleSync = (event: MessageEvent<string>) => {
      const syncEvent = parseSyncEvent(event)
      if (!syncEvent) return
      if (syncEvent.lastSuccessAt === lastSyncId) return
      lastSyncId = syncEvent.lastSuccessAt

      if (onEvent) {
        onEvent(syncEvent)
        return
      }

      queryClient.invalidateQueries({ queryKey })
      queryClient.invalidateQueries({ queryKey: ["inbox", "cards"] })
    }

    const handleTransition = (event: MessageEvent<string>) => {
      const transitionEvent = parseTransitionEvent(event)
      if (!transitionEvent) return
      if (trackSeenEventId(seenTransitionIds, transitionEvent.id)) return

      if (onEvent) {
        onEvent(transitionEvent)
        return
      }

      queryClient.invalidateQueries({ queryKey: ["inbox", "cards"] })
      queryClient.invalidateQueries({ queryKey: JULES_SESSIONS_CATALOG_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: ["session", transitionEvent.julesSessionId] })
      queryClient.invalidateQueries({ queryKey: ["activities", transitionEvent.julesSessionId] })
    }

    source.addEventListener("sync", handleSync)
    source.addEventListener("transition", handleTransition)

    return () => {
      source.removeEventListener("sync", handleSync)
      source.removeEventListener("transition", handleTransition)
      source.close()
    }
  }, [enabled, onEvent, queryClient, queryKey])
}
