import { useCallback, useState } from "react"
import { type Workflow, type WorkflowStep } from "@/lib/store"

export function useWorkflowStepEditing(
  workflows: Workflow[],
  updateWorkflow: (id: string, data: Partial<Workflow>) => void,
) {
  const [editingWorkflowId, setEditingWorkflowId] = useState<string | null>(null)
  const [editingStep, setEditingStep] = useState<Partial<WorkflowStep> | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)

  const handleAddStep = useCallback((workflowId: string) => {
    setEditingWorkflowId(workflowId)
    setValidationError(null)
    setEditingStep({
      id: crypto.randomUUID(),
      type: "session",
      config: {},
    })
  }, [])

  const handleSaveStep = () => {
    if (!editingWorkflowId || !editingStep || !editingStep.id) return

    const workflow = workflows.find(w => w.id === editingWorkflowId)
    if (!workflow) return

    if (editingStep.type === "condition") {
      const condition = String(editingStep.config?.condition ?? "").trim()
      if (!condition) {
        setValidationError("Condition expression is required.")
        return
      }
    }

    setValidationError(null)
    const steps = [...workflow.steps]
    const existingIndex = steps.findIndex(s => s.id === editingStep.id)

    if (existingIndex >= 0) {
      steps[existingIndex] = editingStep as WorkflowStep
    } else {
      steps.push(editingStep as WorkflowStep)
    }

    updateWorkflow(editingWorkflowId, {
      steps,
      updatedAt: new Date().toISOString(),
    })
    setEditingStep(null)
  }

  const handleRemoveStep = useCallback(
    (workflow: Workflow, stepId: string) => {
      updateWorkflow(workflow.id, {
        steps: workflow.steps.filter((s) => s.id !== stepId),
        updatedAt: new Date().toISOString(),
      })
    },
    [updateWorkflow],
  )

  const handleEditStepInline = useCallback((workflowId: string, step: WorkflowStep) => {
    setEditingWorkflowId(workflowId)
    setEditingStep(step)
  }, [])

  return {
    editingWorkflowId,
    setEditingWorkflowId,
    editingStep,
    setEditingStep,
    validationError,
    setValidationError,
    handleAddStep,
    handleSaveStep,
    handleRemoveStep,
    handleEditStepInline,
  }
}
