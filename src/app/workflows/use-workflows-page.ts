import { useAppStore } from "@/lib/store"
import { useWorkflowImportExport } from "./use-workflow-import-export"
import { useWorkflowRunState } from "./use-workflow-run-state"
import { useWorkflowStepEditing } from "./use-workflow-step-editing"
import { useWorkflowCrud } from "./use-workflow-crud"
import { useWorkflowFiltering } from "./use-workflow-filtering"

export function useWorkflowsPage() {
  const workflows = useAppStore((state) => state.workflows)
  const addWorkflow = useAppStore((state) => state.addWorkflow)
  const setWorkflows = useAppStore((state) => state.setWorkflows)
  const updateWorkflow = useAppStore((state) => state.updateWorkflow)
  const removeWorkflow = useAppStore((state) => state.removeWorkflow)
  const runWorkflow = useAppStore((state) => state.runWorkflow)

  const importExport = useWorkflowImportExport(workflows, setWorkflows)
  const runState = useWorkflowRunState(runWorkflow)
  const stepEditing = useWorkflowStepEditing(workflows, updateWorkflow)
  const crud = useWorkflowCrud(workflows, addWorkflow, removeWorkflow)
  const filtering = useWorkflowFiltering(workflows)

  return {
    workflows,
    ...importExport,
    ...runState,
    ...stepEditing,
    ...crud,
    ...filtering,
  }
}
