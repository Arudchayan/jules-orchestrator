"use client"

import { useState, useCallback } from "react"
import { useAppStore } from "@/lib/store/app-store"
import type { TouchedFields } from "./useSessionValidation"

export function useSessionForm() {
  const templates = useAppStore((state) => state.templates)
  const [prompt, setPrompt] = useState("")
  const [title, setTitle] = useState("")
  const [sourceFilter, setSourceFilter] = useState("")
  const [requireApproval, setRequireApproval] = useState(true)
  const [autoCreatePR, setAutoCreatePR] = useState(true)
  const [showErrors, setShowErrors] = useState(false)
  const [touched, setTouched] = useState<TouchedFields>({})

  const trimmedPrompt = prompt.trim()
  const trimmedTitle = title.trim()

  const touchField = useCallback((field: keyof TouchedFields) => {
    setTouched((prev) => ({ ...prev, [field]: true }))
  }, [])

  const handlePromptChange = useCallback((value: string) => {
    setPrompt(value)
    if (value) touchField("prompt")
  }, [touchField])

  const handleTitleChange = useCallback((value: string) => {
    setTitle(value)
    if (value) touchField("title")
  }, [touchField])

  const handleSourceChange = useCallback((source: string) => {
    setSourceFilter(source)
    if (source) touchField("source")
  }, [touchField])

  return {
    prompt,
    setPrompt: handlePromptChange,
    title,
    setTitle: handleTitleChange,
    sourceFilter,
    setSourceFilter: handleSourceChange,
    requireApproval,
    setRequireApproval,
    autoCreatePR,
    setAutoCreatePR,
    showErrors,
    setShowErrors,
    trimmedPrompt,
    trimmedTitle,
    templates,
    touched,
    touchField,
  }
}
