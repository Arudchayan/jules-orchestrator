"use client"

export interface TouchedFields {
  title?: boolean
  prompt?: boolean
  source?: boolean
  branch?: boolean
}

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
    touched?: TouchedFields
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
      touched = {},
    } = params

    const errors: Record<string, string> = {}

    // Only validate fields that have been touched (interacted with)
    if (touched.title) {
      if (!trimmedTitle && titleLength > 0) {
        errors.title = "Title cannot be only whitespace."
      } else if (trimmedTitle.length > 80) {
        errors.title = "Title must be 80 characters or fewer."
      }
    }
    if (touched.prompt) {
      if (!trimmedPrompt) {
        errors.prompt = "Prompt is required."
      }
    }
    if (touched.source) {
      if (!selectedSource) {
        errors.source = "Repository is required."
      }
    }
    if (touched.branch) {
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
    }

    return errors
  }

  return { getValidationErrors }
}
