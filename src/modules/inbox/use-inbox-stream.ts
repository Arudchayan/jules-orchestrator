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

    const source = new EventSource("/api/inbox/stream", { withCredentials: true })
    const handleSync = (event: MessageEvent<string>) => {
      const syncEvent = parseSyncEvent(event)
      if (!syncEvent) return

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

      if (onEvent) {
        onEvent(transitionEvent)
        return
      }

      queryClient.invalidateQueries({ queryKey: ["inbox", "cards"] })
      queryClient.invalidateQueries({ queryKey: JULES_SESSIONS_CATALOG_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: ["session", transitionEvent.julesSessionId] })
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
