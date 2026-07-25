"use client"

import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { JULES_SESSIONS_CATALOG_QUERY_KEY } from "@/hooks/use-jules-sessions-catalog"

export type InboxStreamEvent = {
  type: "sync"
  lastSuccessAt: string
}

export type UseInboxStreamOptions = {
  enabled?: boolean
  onEvent?: (event: InboxStreamEvent) => void
  queryKey?: readonly unknown[]
}

function parseSyncEvent(event: MessageEvent<string>): InboxStreamEvent | null {
  try {
    const data = JSON.parse(event.data) as Partial<InboxStreamEvent>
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
    }

    source.addEventListener("sync", handleSync)

    return () => {
      source.removeEventListener("sync", handleSync)
      source.close()
    }
  }, [enabled, onEvent, queryClient, queryKey])
}
