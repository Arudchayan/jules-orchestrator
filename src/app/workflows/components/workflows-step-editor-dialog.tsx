"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { WorkflowStepEditor } from "@/components/workflow-step-editor"
import { type WorkflowStep } from "@/lib/store"

type WorkflowsStepEditorDialogProps = {
  editingStep: Partial<WorkflowStep> | null
  validationError: string | null
  onOpenChange: (open: boolean) => void
  onStepChange: (step: Partial<WorkflowStep>) => void
  onSave: () => void
  onCancel: () => void
}

export function WorkflowsStepEditorDialog({
  editingStep,
  validationError,
  onOpenChange,
  onStepChange,
  onSave,
  onCancel,
}: WorkflowsStepEditorDialogProps) {
  return (
    <Dialog open={!!editingStep} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {editingStep ? (editingStep.id ? "Edit Step" : "Add Step") : ""}
          </DialogTitle>
          <DialogDescription className="sr-only">Form to add or edit a workflow step.</DialogDescription>
        </DialogHeader>
        {editingStep && (
          <WorkflowStepEditor
            step={editingStep}
            onChange={onStepChange}
            onSave={onSave}
            onCancel={onCancel}
            validationError={validationError}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
