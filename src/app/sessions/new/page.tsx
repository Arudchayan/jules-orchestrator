"use client"

import * as React from "react"
import { AlertCircle } from "lucide-react"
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
  const showEmptyRepoRemediation =
    sources.sourcesFetched &&
    !sources.sourcesLoading &&
    !sources.sourcesFetching &&
    sources.sources.length === 0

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
          {showEmptyRepoRemediation ? (
            <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/25 dark:text-amber-100">
              <div className="flex gap-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <p className="font-medium">No repositories found for this Jules key.</p>
                  <p>
                    Confirm the key can access repositories in Jules, clear the source filter, or
                    reconnect the key from Settings before starting a new session.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {creation.createMutation.isError && (
            <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
              <div className="flex gap-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <p className="font-medium">Failed to create session</p>
                  <p>{creation.createMutation.error?.message || "An unexpected error occurred."}</p>
                </div>
              </div>
            </div>
          )}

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
