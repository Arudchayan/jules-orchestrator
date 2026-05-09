import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"
import { type Workflow } from "@/lib/store"
import { duplicateWorkflow } from "@/lib/data-management"

export function useWorkflowCrud(
  workflows: Workflow[],
  addWorkflow: (workflow: Workflow) => void,
  removeWorkflow: (id: string) => void,
) {
  const [isCreating, setIsCreating] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [deletingWorkflowId, setDeletingWorkflowId] = useState<string | null>(null)

  const automatedWorkflowCount = useMemo(() => {
    let count = 0
    for (const workflow of workflows) {
      if (workflow.steps.length > 0) {
        count++
      }
    }
    return count
  }, [workflows])

  const handleCreate = () => {
    if (!name) return
    const newWorkflow: Workflow = {
      id: crypto.randomUUID(),
      name,
      description,
      steps: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    addWorkflow(newWorkflow)
    setName("")
    setDescription("")
    setIsCreating(false)
  }

  const handleDuplicate = useCallback((workflow: Workflow) => {
    const result = duplicateWorkflow(workflow)
    if (result.success) {
      toast.success(result.message)
    } else {
      toast.error(result.message)
    }
  }, [])

  const handleDeleteRequest = useCallback((workflowId: string) => {
    setDeletingWorkflowId(workflowId)
  }, [])

  const handleConfirmDelete = () => {
    if (deletingWorkflowId) {
      removeWorkflow(deletingWorkflowId)
      setDeletingWorkflowId(null)
    }
  }

  return {
    isCreating,
    setIsCreating,
    name,
    setName,
    description,
    setDescription,
    deletingWorkflowId,
    setDeletingWorkflowId,
    automatedWorkflowCount,
    handleCreate,
    handleDuplicate,
    handleDeleteRequest,
    handleConfirmDelete,
  }
}
