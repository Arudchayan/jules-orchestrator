"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { JULES_SESSIONS_CATALOG_QUERY_KEY } from "@/hooks/use-jules-sessions-catalog"
import { getJulesClient, getSessionId } from "@/modules/jules-bridge"

export function useSessionCreation() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const client = getJulesClient()

  const createMutation = useMutation({
    mutationFn: async (params: {
      selectedSource: string
      trimmedPrompt: string
      trimmedTitle: string
      branchValidation: string
      requireApproval: boolean
      autoCreatePR: boolean
    }) => {
      const {
        selectedSource,
        trimmedPrompt,
        trimmedTitle,
        branchValidation,
        requireApproval,
        autoCreatePR,
      } = params

      if (!client || !selectedSource || !trimmedPrompt || !branchValidation) return

      return client.createSession({
        prompt: trimmedPrompt,
        title: trimmedTitle || undefined,
        sourceContext: {
          source: selectedSource,
          githubRepoContext: { startingBranch: branchValidation },
        },
        requirePlanApproval: requireApproval,
        automationMode: autoCreatePR ? "AUTO_CREATE_PR" : undefined,
      })
    },
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: JULES_SESSIONS_CATALOG_QUERY_KEY })
      if (session) {
        toast.success("Session created successfully.")
        router.push(`/sessions/${getSessionId(session)}`)
      }
    }
  })

  return { createMutation }
}
