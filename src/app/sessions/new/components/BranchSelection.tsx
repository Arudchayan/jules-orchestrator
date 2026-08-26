"use client"

import { Input } from "@/components/ui/input"
import type { Source } from "@/modules/jules-bridge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface BranchSelectionProps {
  selectedSourceObj: Source | undefined
  branchMode: "existing" | "new"
  setBranchMode: (mode: "existing" | "new") => void
  defaultBranchName: string
  branchCount: number
  showBranchDisclosure: boolean
  branch: string
  setBranch: (value: string) => void
  branchOptions: { displayName: string }[]
  newBranchName: string
  setNewBranchName: (value: string) => void
  setShowErrors: (value: boolean) => void
  showErrors: boolean
  validationErrors: Record<string, string>
}

function BranchModeToggle({
  branchMode,
  setBranchMode,
}: {
  branchMode: "existing" | "new"
  setBranchMode: (mode: "existing" | "new") => void
}) {
  return (
    <div className="inline-flex rounded-lg border bg-muted/20 p-1">
      <button
        type="button"
        onClick={() => setBranchMode("existing")}
        aria-pressed={branchMode === "existing"}
        className={`rounded-md px-3 py-1.5 text-sm transition ${
          branchMode === "existing"
            ? "bg-primary/20 text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        Existing branch
      </button>
      <button
        type="button"
        onClick={() => setBranchMode("new")}
        aria-pressed={branchMode === "new"}
        className={`rounded-md px-3 py-1.5 text-sm transition ${
          branchMode === "new"
            ? "bg-primary/20 text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        New branch
      </button>
    </div>
  )
}

function BranchInfo({
  defaultBranchName,
  branchCount,
}: {
  defaultBranchName: string
  branchCount: number
}) {
  if (!defaultBranchName && branchCount <= 0) return null

  return (
    <p className="text-xs text-muted-foreground">
      {defaultBranchName
        ? `Default: ${defaultBranchName}`
        : "Default branch unavailable"}
      {branchCount > 0 ? ` \u2022 ${branchCount} branches` : ""}
    </p>
  )
}

function BranchSelect({
  branch,
  onBranchChange,
  branchOptions,
  branchInputId,
  showErrors,
  validationErrors,
  branchErrorId,
}: {
  branch: string
  onBranchChange: (value: string) => void
  branchOptions: { displayName: string }[]
  branchInputId: string
  showErrors: boolean
  validationErrors: Record<string, string>
  branchErrorId: string
}) {
  return (
    <>
      <label htmlFor={branchInputId} className="sr-only">Existing branch</label>
      <Select value={branch} onValueChange={onBranchChange}>
        <SelectTrigger
          id={branchInputId}
          aria-describedby={showErrors && validationErrors.branch ? branchErrorId : undefined}
          className="w-full"
        >
          <SelectValue placeholder="Select a branch" />
        </SelectTrigger>
        <SelectContent>
          {branchOptions.map((b) => (
            <SelectItem key={b.displayName} value={b.displayName}>
              {b.displayName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  )
}

function ExistingBranchSection({
  defaultBranchName,
  branchCount,
  showBranchDisclosure,
  branch,
  setBranch,
  branchOptions,
  showErrors,
  validationErrors,
}: {
  defaultBranchName: string
  branchCount: number
  showBranchDisclosure: boolean
  branch: string
  setBranch: (value: string) => void
  branchOptions: { displayName: string }[]
  showErrors: boolean
  validationErrors: Record<string, string>
}) {
  const branchExistingInputId = "session-existing-branch"
  const branchErrorId = "session-branch-error"

  return (
    <>
      <BranchInfo defaultBranchName={defaultBranchName} branchCount={branchCount} />
      {showBranchDisclosure ? (
        <details className="rounded-lg border bg-card">
          <summary className="cursor-pointer select-none px-4 py-2 text-sm">
            View branches
          </summary>
          <div className="p-3 pt-2">
            <BranchSelect
              branch={branch}
              onBranchChange={setBranch}
              branchOptions={branchOptions}
              branchInputId={branchExistingInputId}
              showErrors={showErrors}
              validationErrors={validationErrors}
              branchErrorId={branchErrorId}
            />
          </div>
        </details>
      ) : (
        <BranchSelect
          branch={branch}
          onBranchChange={setBranch}
          branchOptions={branchOptions}
          branchInputId={branchExistingInputId}
          showErrors={showErrors}
          validationErrors={validationErrors}
          branchErrorId={branchErrorId}
        />
      )}
      {showErrors && validationErrors.branch && (
        <p id={branchErrorId} role="alert" aria-live="assertive" className="text-xs text-destructive">{validationErrors.branch}</p>
      )}
    </>
  )
}

function NewBranchSection({
  newBranchName,
  setNewBranchName,
  setShowErrors,
  showErrors,
  validationErrors,
}: {
  newBranchName: string
  setNewBranchName: (value: string) => void
  setShowErrors: (value: boolean) => void
  showErrors: boolean
  validationErrors: Record<string, string>
}) {
  const branchNewInputId = "session-new-branch"
  const branchNewHelpId = "session-new-branch-help"
  const branchErrorId = "session-branch-error"

  return (
    <div className="space-y-2">
      <label htmlFor={branchNewInputId} className="text-sm font-medium">New branch name</label>
      <Input
        id={branchNewInputId}
        placeholder="e.g., jules/new-feature"
        value={newBranchName}
        onChange={(e) => setNewBranchName(e.target.value)}
        onBlur={() => setShowErrors(true)}
        aria-describedby={showErrors && validationErrors.branch ? `${branchErrorId} ${branchNewHelpId}` : branchNewHelpId}
        className={showErrors && validationErrors.branch ? "border-destructive" : ""}
      />
      {showErrors && validationErrors.branch && (
        <p id={branchErrorId} role="alert" aria-live="assertive" className="text-xs text-destructive">{validationErrors.branch}</p>
      )}
      <p id={branchNewHelpId} className="text-xs text-muted-foreground">
        New branches are created from the default branch.
      </p>
    </div>
  )
}

export function BranchSelection({
  selectedSourceObj,
  branchMode,
  setBranchMode,
  defaultBranchName,
  branchCount,
  showBranchDisclosure,
  branch,
  setBranch,
  branchOptions,
  newBranchName,
  setNewBranchName,
  setShowErrors,
  showErrors,
  validationErrors,
}: BranchSelectionProps) {
  if (!selectedSourceObj) return null

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Branching</p>
      <p className="text-xs text-muted-foreground">
        Choose an existing branch or create a new one for this session.
      </p>
      <BranchModeToggle branchMode={branchMode} setBranchMode={setBranchMode} />
      {branchMode === "existing" ? (
        <ExistingBranchSection
          defaultBranchName={defaultBranchName}
          branchCount={branchCount}
          showBranchDisclosure={showBranchDisclosure}
          branch={branch}
          setBranch={setBranch}
          branchOptions={branchOptions}
          showErrors={showErrors}
          validationErrors={validationErrors}
        />
      ) : (
        <NewBranchSection
          newBranchName={newBranchName}
          setNewBranchName={setNewBranchName}
          setShowErrors={setShowErrors}
          showErrors={showErrors}
          validationErrors={validationErrors}
        />
      )}
    </div>
  )
}
