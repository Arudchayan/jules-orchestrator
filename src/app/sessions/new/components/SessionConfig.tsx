import * as React from "react"
import { TaskDetails } from "./TaskDetails"
import { QuickStartTemplates } from "./QuickStartTemplates"
import { SourceSelection } from "./SourceSelection"
import { SourceDetails } from "./SourceDetails"
import { BranchSelection } from "./BranchSelection"
import { WorkflowSettings } from "./WorkflowSettings"
import type { Source } from "@/lib/jules-api"
import type { Template } from "@/lib/store/types"

interface FormState {
  title: string;
  setTitle: (t: string) => void;
  prompt: string;
  setPrompt: (p: string) => void;
  showErrors: boolean;
  setShowErrors: (s: boolean) => void;
  templates: Template[];
  sourceFilter: string;
  setSourceFilter: (f: string) => void;
  requireApproval: boolean;
  setRequireApproval: (r: boolean) => void;
  autoCreatePR: boolean;
  setAutoCreatePR: (a: boolean) => void;
}

interface SourcesState {
  sourcesLoading: boolean;
  sourcesFetching: boolean;
  sources: Source[];
  selectedSource: string;
  setSelectedSource: (s: string) => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  selectedSourceObj: Source | undefined;
  sourceLoading: boolean;
  sourceDetails: unknown;
  selectedSourceId: string;
}

interface BranchesState {
  setBranch: (b: string) => void;
  setBranchMode: (m: "existing" | "new") => void;
  setNewBranchName: (n: string) => void;
  defaultBranchName: string;
  branchOptions: unknown[];
  branchMode: "existing" | "new";
  branchCount: number;
  showBranchDisclosure: boolean;
  branch: string;
  newBranchName: string;
}

interface SessionConfigProps {
  form: FormState;
  sources: SourcesState;
  branches: BranchesState;
  validationErrors: Record<string, string>;
}

export function SessionConfig({ form, sources, branches, validationErrors }: SessionConfigProps) {
  return (
    <div className="space-y-6">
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
        sourceDetails={sources.sourceDetails as Source}
        selectedSourceId={sources.selectedSourceId}
        defaultBranchName={branches.defaultBranchName}
        branchOptions={branches.branchOptions as { displayName: string }[]}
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
        branchOptions={branches.branchOptions as { displayName: string }[]}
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
    </div>
  )
}
