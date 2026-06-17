"use client"

export function useSessionValidation() {
  const validateBranchName = (value: string) => {
    if (!value) return "Enter a branch name."
    if (value.length > 64) return "Branch names must be 64 characters or fewer."
    if (value.startsWith("/") || value.endsWith("/")) {
      return "Branch names cannot start or end with a slash."
    }
    if (value.includes("..")) return "Branch names cannot include consecutive dots."
    if (/[~^:\s?*\[\]\\]/.test(value)) {
      return "Branch names cannot include spaces or ~ ^ : ? * [ ] \\ characters."
    }
    return ""
  }

  const getValidationErrors = (params: {
    trimmedTitle: string
    titleLength: number
    trimmedPrompt: string
    selectedSource: string
    branchMode: "existing" | "new"
    branchValidation: string
    trimmedNewBranch: string
    existingBranchNames: string[]
    autoCreatePR: boolean
    defaultBranchName: string
  }) => {
    const {
      trimmedTitle,
      titleLength,
      trimmedPrompt,
      selectedSource,
      branchMode,
      branchValidation,
      trimmedNewBranch,
      existingBranchNames,
      autoCreatePR,
      defaultBranchName,
    } = params

    const errors: Record<string, string> = {}
    if (!trimmedTitle) {
      errors.title = titleLength > 0 ? "Title cannot be only whitespace." : "Title is required."
    } else if (trimmedTitle.length > 80) {
      errors.title = "Title must be 80 characters or fewer."
    }
    if (!trimmedPrompt) {
      errors.prompt = "Prompt is required."
    }
    if (!selectedSource) {
      errors.source = "Repository is required."
    }
    if (branchMode === "existing") {
      if (!branchValidation) {
        errors.branch = "Select a branch."
      }
    } else {
      const branchError = validateBranchName(trimmedNewBranch)
      if (branchError) {
        errors.branch = branchError
      } else if (
        existingBranchNames.some(
          (existing) => existing.toLowerCase() === trimmedNewBranch.toLowerCase()
        )
      ) {
        errors.branch = "Branch name already exists. Choose a new name."
      }
    }
    if (
      autoCreatePR &&
      branchMode === "existing" &&
      defaultBranchName &&
      branchValidation === defaultBranchName
    ) {
      errors.autoCreatePR =
        "Auto-create PR requires working on a non-default branch."
    }
    return errors
  }

  return { getValidationErrors }
}
