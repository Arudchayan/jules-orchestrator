import { useRef, type ChangeEvent } from "react"
import { toast } from "sonner"
import { logger } from "@/lib/logger"
import { type Workflow, type WorkflowStep } from "@/lib/store"
import { importWorkflow } from "@/lib/data-management"

function isValidWorkflow(w: unknown): w is Workflow {
  if (typeof w !== "object" || w === null) return false
  const obj = w as Record<string, unknown>
  return typeof obj.name === "string" && Array.isArray(obj.steps)
}

function remapWorkflowIds(workflow: Workflow): Workflow {
  const newId = crypto.randomUUID()
  const stepIdMap = new Map<string, string>()
  for (const step of workflow.steps) {
    stepIdMap.set(step.id, crypto.randomUUID())
  }
  return {
    ...workflow,
    id: newId,
    name: `${workflow.name} (Imported)`,
    steps: workflow.steps.map((step: WorkflowStep) => ({
      ...step,
      id: stepIdMap.get(step.id)!,
      nextStepId: step.nextStepId ? stepIdMap.get(step.nextStepId) || step.nextStepId : undefined,
      conditionTrueStepId: step.conditionTrueStepId
        ? stepIdMap.get(step.conditionTrueStepId) || step.conditionTrueStepId
        : undefined,
      conditionFalseStepId: step.conditionFalseStepId
        ? stepIdMap.get(step.conditionFalseStepId) || step.conditionFalseStepId
        : undefined,
    })),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

export function useWorkflowImportExport(
  workflows: Workflow[],
  setWorkflows: (workflows: Workflow[]) => void,
) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleBulkExport = () => {
    if (!workflows.length) return
    const blob = new Blob([JSON.stringify(workflows, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "workflows.json"
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      try {
        const parsed = JSON.parse(text)
        if (Array.isArray(parsed)) {
          const validWorkflows: Workflow[] = []
          for (const item of parsed) {
            if (isValidWorkflow(item)) {
              validWorkflows.push(remapWorkflowIds(item))
            }
          }
          if (validWorkflows.length > 0) {
            setWorkflows([...workflows, ...validWorkflows])
            toast.success(`Imported ${validWorkflows.length} workflows`)
          } else {
            toast.error("No valid workflows found in array.")
          }
          if (e.target) e.target.value = ""
          return
        }
      } catch {
        // Fallback to single import error handling
      }
      const result = importWorkflow(text)
      if (result.success) {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      logger.error(error)
      toast.error("Failed to read workflow file")
    } finally {
      if (e.target) e.target.value = ""
    }
  }

  return { fileInputRef, handleImportClick, handleBulkExport, handleFileChange }
}
