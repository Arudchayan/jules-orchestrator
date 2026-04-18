"use client"

import { useState } from "react"
import type { Template } from "@/lib/store/types"

export function useSessionForm() {
  const templates: Template[] = []
  const [prompt, setPrompt] = useState("")
  const [title, setTitle] = useState("")
  const [sourceFilter, setSourceFilter] = useState("")
  const [requireApproval, setRequireApproval] = useState(true)
  const [autoCreatePR, setAutoCreatePR] = useState(true)
  const [showErrors, setShowErrors] = useState(false)

  const trimmedPrompt = prompt.trim()
  const trimmedTitle = title.trim()

  return {
    prompt,
    setPrompt,
    title,
    setTitle,
    sourceFilter,
    setSourceFilter,
    requireApproval,
    setRequireApproval,
    autoCreatePR,
    setAutoCreatePR,
    showErrors,
    setShowErrors,
    trimmedPrompt,
    trimmedTitle,
    templates,
  }
}
