"use client"

import { CheckCircle2, Code as CodeIcon, CopyPlus, Play, Plus, Search, Save, Trash2, Download, Upload } from "lucide-react"
import dynamic from "next/dynamic"
import { useMemo, useState, useRef } from "react"
import { toast } from "sonner"
import { v4 as uuidv4 } from "uuid"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { type CustomSkill, useAppStore } from "@/lib/store"
import { exportSkill, importSkill } from "@/lib/data-management"

// Dynamic import for Monaco Editor to reduce initial bundle size (~2MB)
const Editor = dynamic(() => import("@monaco-editor/react"), {
  loading: () => (
    <div className="flex h-[min(60vh,520px)] w-full flex-col gap-3 bg-muted/20 p-4" aria-busy="true">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="min-h-0 flex-1 w-full rounded-md" />
      <span className="text-xs text-muted-foreground">Loading editor…</span>
    </div>
  ),
  ssr: false,
})

const DEFAULT_SKILL_CODE = `/**
 * @name MyCustomSkill
 * @description A brief description of what this skill does.
 */
export async function execute(args: any) {
  // Your logic here
  console.log("Hello from custom skill!", args);
  return { success: true, message: "Executed successfully" };
}
`

type SearchableSkill = CustomSkill & { _searchIndex: string }

export default function SkillsPage() {
  const { skills, setSkills, addSkill, updateSkill, removeSkill } = useAppStore()
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [skillToDelete, setSkillToDelete] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Form State
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [code, setCode] = useState(DEFAULT_SKILL_CODE)

  const handleCreate = () => {
    setIsCreating(true)
    setSelectedSkillId(null)
    setName("New Skill")
    setDescription("Describe your skill...")
    setCode(DEFAULT_SKILL_CODE)
  }

  const handleSelect = (id: string) => {
    setIsCreating(false)
    setSelectedSkillId(id)
    const skill = skills.find((s) => s.id === id)
    if (skill) {
      setName(skill.name)
      setDescription(skill.description)
      setCode(skill.code)
    }
  }

  const handleSave = () => {
    if (!name) return toast.error("Skill name is required")

    if (selectedSkillId) {
      updateSkill(selectedSkillId, {
        name,
        description,
        code,
        updatedAt: new Date().toISOString(),
      })
      toast.success("Skill updated")
    } else {
      const newId = uuidv4()
      addSkill({
        id: newId,
        name,
        description,
        code,
        isEnabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      setSelectedSkillId(newId)
      setIsCreating(false)
      toast.success("Skill created")
    }
  }

  const handleDelete = (id: string) => {
    setSkillToDelete(id)
  }

  const confirmDelete = () => {
    if (skillToDelete) {
      removeSkill(skillToDelete)
      if (selectedSkillId === skillToDelete) {
        setSelectedSkillId(null)
        setIsCreating(false)
      }
      toast.success("Skill deleted")
      setSkillToDelete(null)
    }
  }

  const handleDuplicate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const skill = skills.find((s) => s.id === id)
    if (!skill) return

    const newId = uuidv4()
    addSkill({
      ...skill,
      id: newId,
      name: `${skill.name} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    toast.success("Skill duplicated")
  }

  const handleExport = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const skill = skills.find((s) => s.id === id)
    if (!skill) return
    exportSkill(skill)
  }

  const handleBulkExport = () => {
    if (!skills.length) return
    const blob = new Blob([JSON.stringify(skills, null, 2)], {
      type: "application/json",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "skills.json"
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()

      try {
        const parsed = JSON.parse(text)
        if (Array.isArray(parsed)) {
          // Validate and regenerate IDs for bulk import
          const validSkills = parsed.filter((skill) =>
            typeof skill === "object" &&
            skill !== null &&
            typeof skill.name === "string" &&
            typeof skill.code === "string"
          ).map((skill) => ({
            ...skill,
            id: uuidv4(),
            name: `${skill.name} (Imported)`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }))

          if (validSkills.length > 0) {
            setSkills([...skills, ...validSkills])
            toast.success(`Imported ${validSkills.length} skills`)
          } else {
            toast.error("No valid skills found in array.")
          }
          return
        }
      } catch (err) {
        // Fallback to single import error handling
      }

      const result = importSkill(text)

      if (result.success) {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      console.error(error)
      toast.error("Failed to read skill file")
    } finally {
      // Reset input
      if (e.target) e.target.value = ""
    }
  }

  const searchableSkills: SearchableSkill[] = useMemo(() => {
    return skills.map((skill) => ({
      ...skill,
      _searchIndex: (skill.name + " " + (skill.description || "")).toLowerCase(),
    }))
  }, [skills])

  const filteredSkills = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableSkills.filter((skill) => skill._searchIndex.includes(query))
  }, [searchableSkills, searchQuery])

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-6 p-0">
      {/* Sidebar List */}
      <div className="flex w-80 flex-shrink-0 flex-col gap-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold tracking-tight">Custom Skills</h1>
          <div className="flex gap-1">
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept=".json"
              onChange={handleFileChange}
            />
            <Button size="icon" variant="ghost" onClick={handleImportClick} title="Import Skill">
              <Upload className="h-4 w-4" />
              <span className="sr-only">Import Skill</span>
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={handleBulkExport}
              disabled={!skills.length}
              title="Export Skills"
            >
              <Download className="h-4 w-4" />
              <span className="sr-only">Export Skills</span>
            </Button>
            <Button size="sm" onClick={handleCreate}>
              <Plus className="mr-2 h-4 w-4" />
              New
            </Button>
          </div>
        </div>

        {skills.length > 0 && (
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search skills..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 w-full"
            />
          </div>
        )}

        <div className="flex-1 space-y-2 overflow-y-auto pr-2">
          {skills.length === 0 && !isCreating && (
            <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
              <CodeIcon className="mx-auto mb-2 h-8 w-8 opacity-50" />
              <p className="text-sm">No skills yet.</p>
              <Button variant="link" size="sm" onClick={handleCreate} className="text-primary">
                Create your first skill
              </Button>
            </div>
          )}

          {isCreating && (
            <div className="rounded-xl border bg-primary/10 border-primary/20 p-3 cursor-pointer">
              <div className="font-medium text-primary">New Skill (Draft)</div>
              <div className="mt-1 text-xs text-muted-foreground">Unsaved changes</div>
            </div>
          )}

          {filteredSkills.map((skill) => (
            <div
              key={skill.id}
              onClick={() => handleSelect(skill.id)}
              className={`group relative cursor-pointer rounded-xl border p-3 transition-all ${
                selectedSkillId === skill.id
                  ? "border-primary/50 bg-accent shadow-sm"
                  : "bg-card hover:bg-accent/50"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="truncate pr-12 font-medium">{skill.name}</div>
                {skill.isEnabled && <CheckCircle2 className="mt-1 h-3 w-3 text-primary" />}
              </div>
              <div className="mt-1 truncate text-xs text-muted-foreground pr-12">{skill.description}</div>

              <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-all group-hover:opacity-100">
                <button
                  type="button"
                  aria-label="Export skill"
                  onClick={(e) => handleExport(skill.id, e)}
                  className="rounded-lg p-1.5 hover:bg-primary/20 hover:text-primary"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Duplicate skill"
                  onClick={(e) => handleDuplicate(skill.id, e)}
                  className="rounded-lg p-1.5 hover:bg-primary/20 hover:text-primary"
                >
                  <CopyPlus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Delete skill"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleDelete(skill.id)
                  }}
                  className="rounded-lg p-1.5 hover:bg-destructive/20 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          {filteredSkills.length === 0 && skills.length > 0 && !isCreating && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No skills found matching &quot;{searchQuery}&quot;
            </div>
          )}
        </div>
      </div>

      <Dialog open={!!skillToDelete} onOpenChange={(open) => !open && setSkillToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Skill</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this skill? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSkillToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Editor Area */}
      {selectedSkillId || isCreating ? (
        <div className="flex flex-1 flex-col gap-4 overflow-hidden rounded-xl border bg-card">
          {/* Toolbar */}
          <div className="flex items-center justify-between border-b bg-muted/40 p-4">
            <div className="flex flex-1 items-center gap-4">
              <div className="w-1/3">
                <label className="mb-1 block text-xs text-muted-foreground">Skill Name</label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9"
                  placeholder="e.g. Jira Ticket Creator"
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-xs text-muted-foreground">Description</label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="h-9"
                  placeholder="What does this do?"
                />
              </div>
            </div>
            <div className="ml-4 flex items-center gap-2 border-l pl-4">
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  try {
                    const fn = new Function(
                      "args",
                      `
      return (async () => {
        ${code}
        if (typeof execute === 'function') {
          return await execute(args);
        }
        throw new Error('No execute() function found in skill code');
      })();
    `
                    ) as (args: unknown) => Promise<unknown>

                    const result = await fn({ test: true, dryRun: true })
                    toast.success(`Test passed: ${JSON.stringify(result)}`)
                  } catch (err) {
                    toast.error(`Test failed: ${err instanceof Error ? err.message : String(err)}`)
                  }
                }}
              >
                <Play className="mr-2 h-4 w-4" />
                Test Run
              </Button>
              <Button size="sm" onClick={handleSave}>
                <Save className="mr-2 h-4 w-4" />
                Save Skill
              </Button>
            </div>
          </div>

          {/* Editor */}
          <div className="relative flex-1">
            <Editor
              height="100%"
              defaultLanguage="typescript"
              theme="vs-dark"
              value={code}
              onChange={(value) => setCode(value || "")}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                padding: { top: 20 },
                scrollBeyondLastLine: false,
                automaticLayout: true,
              }}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed bg-muted/10 text-muted-foreground">
          <CodeIcon className="mb-4 h-16 w-16 opacity-20" />
          <p>Select a skill to edit or create a new one.</p>
        </div>
      )}
    </div>
  )
}
