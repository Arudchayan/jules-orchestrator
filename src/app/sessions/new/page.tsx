"use client"

import * as React from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { SessionHeader } from "./components/SessionHeader"
import { TaskDetails } from "./components/TaskDetails"
import { QuickStartTemplates } from "./components/QuickStartTemplates"
import { SourceSelection } from "./components/SourceSelection"
import { SourceDetails } from "./components/SourceDetails"
import { BranchSelection } from "./components/BranchSelection"
import { WorkflowSettings } from "./components/WorkflowSettings"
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
  })

  const isFormValid = Object.keys(validationErrors).length === 0

  const handleSubmit = () => {
    form.setShowErrors(true)
    if (!isFormValid) return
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
    <div className="flex max-w-3xl flex-col gap-6 p-0">
      <SessionHeader />

      <Card>
        <CardHeader>
          <CardTitle>Task Details</CardTitle>
          <CardDescription>Describe what you want Jules to do</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <TaskDetails
            title={form.title}
            setTitle={form.setTitle}
            prompt={form.prompt}
            setPrompt={form.setPrompt}
            showErrors={form.showErrors}
            validationErrors={validationErrors}
            setShowErrors={form.setShowErrors}
          />

          <QuickStartTemplates
            templates={form.templates}
            setPrompt={form.setPrompt}
            setTitle={form.setTitle}
            currentTitle={form.title}
          />

          <SourceSelection
            sourceFilter={form.sourceFilter}
            setSourceFilter={form.setSourceFilter}
            sourcesLoading={sources.sourcesLoading}
            sourcesFetching={sources.sourcesFetching}
            sources={sources.sources}
            selectedSource={sources.selectedSource}
            setSelectedSource={sources.setSelectedSource}
            setBranch={branches.setBranch}
            setBranchMode={branches.setBranchMode}
            setNewBranchName={branches.setNewBranchName}
            setShowErrors={form.setShowErrors}
            showErrors={form.showErrors}
            validationErrors={validationErrors}
            hasNextPage={sources.hasNextPage}
            isFetchingNextPage={sources.isFetchingNextPage}
            fetchNextPage={sources.fetchNextPage}
          />

          <SourceDetails
            selectedSourceObj={sources.selectedSourceObj}
            sourceLoading={sources.sourceLoading}
            sourceDetails={sources.sourceDetails}
            selectedSourceId={sources.selectedSourceId}
            defaultBranchName={branches.defaultBranchName}
            branchOptions={branches.branchOptions}
          />

          <BranchSelection
            selectedSourceObj={sources.selectedSourceObj}
            branchMode={branches.branchMode}
            setBranchMode={branches.setBranchMode}
            defaultBranchName={branches.defaultBranchName}
            branchCount={branches.branchCount}
            showBranchDisclosure={branches.showBranchDisclosure}
            branch={branches.branch}
            setBranch={branches.setBranch}
            branchOptions={branches.branchOptions}
            newBranchName={branches.newBranchName}
            setNewBranchName={branches.setNewBranchName}
            setShowErrors={form.setShowErrors}
            showErrors={form.showErrors}
            validationErrors={validationErrors}
          />

          <WorkflowSettings
            requireApproval={form.requireApproval}
            setRequireApproval={form.setRequireApproval}
            autoCreatePR={form.autoCreatePR}
            setAutoCreatePR={form.setAutoCreatePR}
            showErrors={form.showErrors}
            validationErrors={validationErrors}
          />
        </CardContent>
      </Card>

      <SubmitButton
        onSubmit={handleSubmit}
        isPending={creation.createMutation.isPending}
        isFormValid={isFormValid}
        showErrors={form.showErrors}
        isCooldownActive={rateLimit.isCooldownActive}
        rateLimitReset={rateLimit.rateLimitReset}
        onRateLimitExpire={rateLimit.handleExpire}
      />
    </div>
  )
}
