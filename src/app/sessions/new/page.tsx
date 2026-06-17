"use client"

import * as React from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { SessionHeader } from "./components/SessionHeader"
import { SessionConfig } from "./components/SessionConfig"
import { SubmitButton } from "./components/SubmitButton"
import { useSessionForm } from "./hooks/useSessionForm"
import { useSessionSources } from "./hooks/useSessionSources"
import { useSessionBranches } from "./hooks/useSessionBranches"
import { useSessionValidation } from "./hooks/useSessionValidation"
import { useSessionCreation } from "./hooks/useSessionCreation"
import { useRateLimit } from "./hooks/useRateLimit"

export default function NewSessionPage() {
  const form = useSessionForm()
  const sources = useSessionSources(form.sourceFilter)
  const branches = useSessionBranches(sources.selectedSourceObj, sources.sourceDetails)
  const validation = useSessionValidation()
  const creation = useSessionCreation()
  const rateLimit = useRateLimit()

  // Only validate fields that have been touched
  const validationErrors = validation.getValidationErrors({
    trimmedTitle: form.trimmedTitle,
    titleLength: form.title.length,
    trimmedPrompt: form.trimmedPrompt,
    selectedSource: sources.selectedSource,
    branchMode: branches.branchMode,
    branchValidation: branches.branchValidation,
    trimmedNewBranch: branches.trimmedNewBranch,
    existingBranchNames: branches.existingBranchNames,
    autoCreatePR: form.autoCreatePR,
    defaultBranchName: branches.defaultBranchName,
    touched: form.showErrors ? undefined : form.touched,
  })

  const handleSubmit = () => {
    form.setShowErrors(true)
    form.touchField("title")
    form.touchField("prompt")
    form.touchField("source")
    form.touchField("branch")

    const allErrors = validation.getValidationErrors({
      trimmedTitle: form.trimmedTitle,
      titleLength: form.title.length,
      trimmedPrompt: form.trimmedPrompt,
      selectedSource: sources.selectedSource,
      branchMode: branches.branchMode,
      branchValidation: branches.branchValidation,
      trimmedNewBranch: branches.trimmedNewBranch,
      existingBranchNames: branches.existingBranchNames,
      autoCreatePR: form.autoCreatePR,
      defaultBranchName: branches.defaultBranchName,
    })

    if (Object.keys(allErrors).length > 0) {
      const firstInvalidId =
        allErrors.title ? "session-title" :
        allErrors.prompt ? "session-prompt" :
        allErrors.source ? "session-source-filter" :
        allErrors.branch ? (branches.branchMode === "new" ? "session-new-branch" : "session-existing-branch") :
        null
      if (firstInvalidId) {
        document.getElementById(firstInvalidId)?.focus()
      }
      return
    }
    creation.createMutation.mutate({
      selectedSource: sources.selectedSource,
      trimmedPrompt: form.trimmedPrompt,
      trimmedTitle: form.trimmedTitle,
      branchValidation: branches.branchValidation,
      requireApproval: form.requireApproval,
      autoCreatePR: form.autoCreatePR,
    })
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-0">
      <SessionHeader />

      <Card>
        <CardHeader>
          <CardTitle>Task Details</CardTitle>
          <CardDescription>Describe what you want Jules to do</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <SessionConfig
            form={form}
            sources={sources}
            branches={branches}
            validationErrors={validationErrors}
          />
        </CardContent>
      </Card>

      <SubmitButton
        onSubmit={handleSubmit}
        isPending={creation.createMutation.isPending}
        isCooldownActive={rateLimit.isCooldownActive}
        rateLimitReset={rateLimit.rateLimitReset}
        onRateLimitExpire={rateLimit.handleExpire}
      />
    </div>
  )
}
