"use client"

import { ClipboardList, Plus } from "lucide-react"
import type { ChangeEvent, MouseEvent } from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"

import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { duplicateRunbook, exportRunbook, importRunbook } from "@/lib/data-management"
import type { Runbook, RunbookStep } from "@/lib/store"
import { useAppStore } from "@/lib/store"
import { toast } from "sonner"

import { RunbookCard } from "./components/runbook-card"
import { RunbookCreateForm } from "./components/runbook-create-form"
import { RunbookDeleteConfirmDialog } from "./components/runbook-delete-confirm-dialog"
import { RunbooksFilteredEmpty } from "./components/runbooks-filtered-empty"
import { RunbooksHeaderActions } from "./components/runbooks-header-actions"
import { RunbooksSearchBar } from "./components/runbooks-search-bar"
import { ALERT_OPTIONS } from "./runbooks-constants"
import type { SearchableRunbook } from "./runbooks-types"
import { createEmptyStep } from "./runbooks-utils"

export function RunbooksPageClient() {
  const { runbooks, addRunbook, removeRunbook, scheduledJobs, workflows } = useAppStore()
  const searchParams = useSearchParams()
  const initialQuery = searchParams.get("q") ?? ""

  const [isCreating, setIsCreating] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [steps, setSteps] = useState<RunbookStep[]>([createEmptyStep()])
  const [alertIds, setAlertIds] = useState<string[]>([])
  const [scheduleIds, setScheduleIds] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState(initialQuery)
  const [deleteTarget, setDeleteTarget] = useState<Runbook | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const searchableRunbooks: SearchableRunbook[] = useMemo(() => {
    return runbooks.map((runbook) => ({
      ...runbook,
      _searchIndex: (runbook.name + " " + (runbook.description || "")).toLowerCase(),
    }))
  }, [runbooks])

  const filteredRunbooks = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableRunbooks.filter((runbook) => {
      return runbook._searchIndex.includes(query)
    })
  }, [searchableRunbooks, searchQuery])

  useEffect(() => {
    const query = searchParams.get("q") ?? ""
    setSearchQuery(query)
  }, [searchParams])

  const scheduleOptions = useMemo(() => {
    const workflowMap = new Map<string, string>(workflows.map((w) => [w.id, w.name]));
    return scheduledJobs.map((job) => {
      const workflowName = workflowMap.get(job.workflowId)
      return {
        id: job.id,
        label: `${workflowName ?? "Unknown Workflow"} • ${job.cron}`,
      }
    })
  }, [scheduledJobs, workflows])

  const alertMap = useMemo(
    () => new Map(ALERT_OPTIONS.map((option) => [option.id, option])),
    []
  )

  const scheduleMap = useMemo(
    () => new Map(scheduleOptions.map((option) => [option.id, option.label])),
    [scheduleOptions]
  )

  const resetForm = () => {
    setName("")
    setDescription("")
    setSteps([createEmptyStep()])
    setAlertIds([])
    setScheduleIds([])
    setIsCreating(false)
  }

  const handleDuplicate = (runbook: Runbook, e: MouseEvent) => {
    e.stopPropagation()
    const result = duplicateRunbook(runbook)
    if (result.success) {
      toast.success(result.message)
    } else {
      toast.error(result.message)
    }
  }

  const handleCreate = () => {
    const trimmedSteps = steps
      .map((step) => ({
        ...step,
        title: step.title.trim(),
        detail: step.detail?.trim(),
      }))
      .filter((step) => step.title.length > 0)

    if (!name.trim() || trimmedSteps.length === 0) return

    const now = new Date().toISOString()
    const newRunbook: Runbook = {
      id: crypto.randomUUID(),
      name: name.trim(),
      description: description.trim(),
      steps: trimmedSteps,
      alertIds,
      scheduleIds,
      createdAt: now,
      updatedAt: now,
    }

    addRunbook(newRunbook)
    resetForm()
  }

  const updateStep = (index: number, updates: Partial<RunbookStep>) => {
    setSteps((prev) =>
      prev.map((step, stepIndex) => (stepIndex === index ? { ...step, ...updates } : step))
    )
  }

  const addStep = () => {
    setSteps((prev) => [...prev, createEmptyStep()])
  }

  const removeStep = (index: number) => {
    setSteps((prev) => prev.filter((_, stepIndex) => stepIndex !== index))
  }

  const toggleAlert = (id: string) => {
    setAlertIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  const toggleSchedule = (id: string) => {
    setScheduleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const result = importRunbook(text)

      if (result.success) {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      console.error(error)
      toast.error("Failed to read runbook file")
    } finally {
      if (e.target) e.target.value = ""
    }
  }

  const handleExport = (runbook: Runbook) => {
    exportRunbook(runbook)
  }

  const confirmDeleteRunbook = () => {
    if (deleteTarget) {
      removeRunbook(deleteTarget.id)
    }
    setDeleteTarget(null)
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      <RunbookDeleteConfirmDialog
        open={deleteTarget !== null}
        runbookName={deleteTarget?.name ?? ""}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={confirmDeleteRunbook}
      />
      <PageHeader title="Runbooks" description="Steps and triggers for incidents.">
        <RunbooksHeaderActions
          fileInputRef={fileInputRef}
          isCreating={isCreating}
          onImportFileChange={handleFileChange}
          onImportClick={handleImportClick}
          onNewRunbook={() => setIsCreating(true)}
        />
      </PageHeader>

      {isCreating && (
        <RunbookCreateForm
          name={name}
          description={description}
          steps={steps}
          alertIds={alertIds}
          scheduleIds={scheduleIds}
          scheduleOptions={scheduleOptions}
          onNameChange={setName}
          onDescriptionChange={setDescription}
          onAddStep={addStep}
          onRemoveStep={removeStep}
          onUpdateStep={updateStep}
          onToggleAlert={toggleAlert}
          onToggleSchedule={toggleSchedule}
          onCancel={resetForm}
          onCreate={handleCreate}
        />
      )}

      {runbooks.length > 0 && !isCreating && (
        <RunbooksSearchBar value={searchQuery} onChange={setSearchQuery} />
      )}

      {runbooks.length === 0 && !isCreating ? (
        <EmptyState
          icon={ClipboardList}
          title="No runbooks yet"
          description="Add steps and link alerts or schedules."
          action={
            <Button onClick={() => setIsCreating(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create your first runbook
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {filteredRunbooks.length === 0 && !isCreating ? (
            <RunbooksFilteredEmpty searchQuery={searchQuery} />
          ) : (
            filteredRunbooks.map((runbook) => (
              <RunbookCard
                key={runbook.id}
                runbook={runbook}
                alertMap={alertMap}
                scheduleMap={scheduleMap}
                onDuplicate={handleDuplicate}
                onExport={handleExport}
                onRequestDelete={setDeleteTarget}
              />
            ))
          )}
        </div>
      )}
    </div>
  )
}
