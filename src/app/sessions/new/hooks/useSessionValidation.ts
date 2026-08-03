"use client"

export interface TouchedFields {
  title?: boolean
  prompt?: boolean
  source?: boolean
  branch?: boolean
}

function validateBranchName(value: string) {
  if (!value) return "Enter a branch name."
  if (value.length > 64) return "Branch names must be 64 characters or fewer."
  if (value.startsWith("/") || value.endsWith("/")) {
    return "Branch names cannot start or end with a slash."
  }
  if (value.endsWith(".") || value.endsWith(".lock")) {
    return "Branch names cannot end with a dot or .lock."
  }
  if (value.includes("..")) return "Branch names cannot include consecutive dots."
  if (value.includes("@{")) return "Branch names cannot include @{."
  if (/[~^:\\s?*[\]\\\\]/.test(value)) {
    return "Branch names cannot include spaces or ~ ^ : ? * [ ] \\ characters."
  }
  return ""
}

function validateBranchField(
  branchMode: "existing" | "new",
  branchValidation: string,
  trimmedNewBranch: string,
  existingBranchNames: string[],
): string {
  if (branchMode === "existing") {
    if (!branchValidation) return "Select a branch."
    return ""
  }
  const branchError = validateBranchName(trimmedNewBranch)
  if (branchError) return branchError
  if (
    existingBranchNames.some(
      (existing) => existing.toLowerCase() === trimmedNewBranch.toLowerCase(),
    )
  ) {
    return "Branch name already exists. Choose a new name."
  }
  return ""
}

function validateAutoCreatePR(
  autoCreatePR: boolean,
  branchMode: "existing" | "new",
  defaultBranchName: string,
  branchValidation: string,
): string {
  if (
    autoCreatePR &&
    branchMode === "existing" &&
    defaultBranchName &&
    branchValidation === defaultBranchName
  ) {
    return "Auto-create PR requires working on a non-default branch."
  }
  return ""
}

export function useSessionValidation() {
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
      touched,
    } = params

    const errors: Record<string, string> = {}
    const fieldsToValidate = touched ?? {
      title: true,
      prompt: true,
      source: true,
      branch: true,
    }

    if (fieldsToValidate.title) {
      if (!trimmedTitle) {
        errors.title = titleLength > 0 ? "Title cannot be only whitespace." : "Title is required."
      } else if (trimmedTitle.length > 80) {
        errors.title = "Title must be 80 characters or fewer."
      }
    }
    if (fieldsToValidate.prompt) {
      if (!trimmedPrompt) {
        errors.prompt = "Prompt is required."
      }
    }
    if (fieldsToValidate.source) {
      if (!selectedSource) {
        errors.source = "Repository is required."
      }
    }
    if (fieldsToValidate.branch) {
      const branchError = validateBranchField(
        branchMode,
        branchValidation,
        trimmedNewBranch,
        existingBranchNames,
      )
      if (branchError) {
        errors.branch = branchError
      }

      const prError = validateAutoCreatePR(
        autoCreatePR,
        branchMode,
        defaultBranchName,
        branchValidation,
      )
      if (prError) {
        errors.autoCreatePR = prError
      }
    }

    return errors
  }

  return { getValidationErrors }
}
