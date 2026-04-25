import * as React from "react"
import { TaskDetails } from "./TaskDetails"
import { QuickStartTemplates } from "./QuickStartTemplates"
import { SourceSelection } from "./SourceSelection"
import { SourceDetails } from "./SourceDetails"
import { BranchSelection } from "./BranchSelection"
import { WorkflowSettings } from "./WorkflowSettings"

import { type useSessionForm } from "../hooks/useSessionForm"
import { type useSessionSources } from "../hooks/useSessionSources"
import { type useSessionBranches } from "../hooks/useSessionBranches"

type SessionConfigProps = {
  form: ReturnType<typeof useSessionForm>;
  sources: ReturnType<typeof useSessionSources>;
  branches: ReturnType<typeof useSessionBranches>;
  validationErrors: Record<string, string>;
};

export function SessionConfig({ form, sources, branches, validationErrors }: SessionConfigProps) {
  return (
    <>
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
    </>
  )
}
