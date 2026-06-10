"use client"

import { useState } from "react"
import type { Source } from "@/lib/jules-api"

export function useSessionBranches(selectedSourceObj: Source | undefined, sourceDetails: Source | null | undefined) {
  const [branch, setBranch] = useState("main")
  const [branchMode, setBranchMode] = useState<"existing" | "new">("existing")
  const [newBranchName, setNewBranchName] = useState("")

  const selectedBranches = selectedSourceObj?.githubRepo?.branches ?? []
  const defaultBranch =
    sourceDetails?.githubRepo?.defaultBranch?.displayName ??
    selectedSourceObj?.githubRepo?.defaultBranch?.displayName
  const branchOptions = sourceDetails?.githubRepo?.branches ?? selectedBranches
  const branchCount = branchOptions.length
  const showBranchDisclosure = branchCount > 8
  const defaultBranchName = defaultBranch ?? ""
  const existingBranchNames = branchOptions.map((item: { displayName: string }) => item.displayName)

  const trimmedNewBranch = newBranchName.trim()

  const getBranchValidation = () => {
    if (branchMode === "existing") {
      return branch || defaultBranchName
    }
    return trimmedNewBranch
  }
  const branchValidation = getBranchValidation()

  return {
    branch,
    setBranch,
    branchMode,
    setBranchMode,
    newBranchName,
    setNewBranchName,
    branchOptions,
    branchCount,
    showBranchDisclosure,
    defaultBranchName,
    existingBranchNames,
    branchValidation,
    trimmedNewBranch,
  }
}
