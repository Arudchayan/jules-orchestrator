import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"

import { JULES_SESSIONS_CATALOG_QUERY_KEY } from "@/hooks/use-jules-sessions-catalog"
import { getJulesClient } from "@/lib/jules-api"

export function useSessionMutations(
  sessionId: string,
  client: ReturnType<typeof getJulesClient>,
  queryClient: ReturnType<typeof useQueryClient>,
  router: ReturnType<typeof useRouter>
) {
  const [message, setMessage] = useState("")

  const sendMutation = useMutation({
    mutationFn: async () => {
      if (!client || !message) return
      const msg = message
      setMessage("")
      await client.sendMessage(`sessions/${sessionId}`, msg)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activities", sessionId] })
    },
  })

  const { mutate: approvePlan, isPending: approvePending } = useMutation({
    mutationFn: async () => {
      if (!client) return
      await client.approvePlan(`sessions/${sessionId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session", sessionId] })
      queryClient.invalidateQueries({ queryKey: ["activities", sessionId] })
    },
  })

  const pauseMutation = useMutation({
    mutationFn: async () => {
      if (!client) return
      await client.pauseSession(`sessions/${sessionId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session", sessionId] })
    },
  })

  const resumeMutation = useMutation({
    mutationFn: async () => {
      if (!client) return
      await client.resumeSession(`sessions/${sessionId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session", sessionId] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!client) return
      await client.deleteSession(`sessions/${sessionId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: JULES_SESSIONS_CATALOG_QUERY_KEY })
      router.push("/sessions")
    },
  })

  return {
    message,
    setMessage,
    sendMessage: () => sendMutation.mutate(),
    sendPending: sendMutation.isPending,
    approvePlan,
    approvePending,
    pauseMutation,
    resumeMutation,
    deleteMutation,
  }
}
