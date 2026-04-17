"use client"

import { CheckCircle2, Bot, CopyPlus, Play, Plus, Search, Save, Trash2, Download, Upload } from "lucide-react"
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
import { Spinner } from "@/components/ui/spinner"
import { type AgentGroup, useAppStore } from "@/lib/store"
import { exportAgentGroup, duplicateAgentGroup, importAgentGroup } from "@/lib/data-management"

export default function AgentGroupsPage() {
  const { agentGroups, addAgentGroup, updateAgentGroup, removeAgentGroup, setAgentGroups } = useAppStore()
  const [selectedAgentGroupId, setSelectedAgentGroupId] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [agentGroupToDelete, setAgentGroupToDelete] = useState<string | null>(null)

  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [framework, setFramework] = useState<"LangGraph" | "CrewAI" | "AutoGen" | "Custom">("LangGraph")
  const [capabilities, setCapabilities] = useState("")
  const [endpoint, setEndpoint] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const selectedAgentGroup = agentGroups.find((g) => g.id === selectedAgentGroupId)

  const handleSelect = (id: string) => {
    const group = agentGroups.find((g) => g.id === id)
    if (group) {
      setSelectedAgentGroupId(id)
      setIsCreating(false)
      setName(group.name)
      setDescription(group.description || "")
      setFramework(group.framework)
      setCapabilities(group.capabilities.join(", "))
      setEndpoint(group.endpoint)
    }
  }

  const handleCreate = () => {
    setSelectedAgentGroupId(null)
    setIsCreating(true)
    setName("New Agent Group")
    setDescription("")
    setFramework("LangGraph")
    setCapabilities("")
    setEndpoint("")
  }

  const handleSave = () => {
    if (!name.trim()) {
      toast.error("Agent Group name is required")
      return
    }

    const capsArray = capabilities.split(",").map(c => c.trim()).filter(Boolean)

    if (isCreating) {
      const newGroup: AgentGroup = {
        id: uuidv4(),
        name,
        description,
        framework,
        capabilities: capsArray,
        endpoint,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      addAgentGroup(newGroup)
      setIsCreating(false)
      setSelectedAgentGroupId(newGroup.id)
      toast.success("Agent Group created")
    } else if (selectedAgentGroupId) {
      updateAgentGroup(selectedAgentGroupId, {
        name,
        description,
        framework,
        capabilities: capsArray,
        endpoint,
        updatedAt: new Date().toISOString(),
      })
      toast.success("Agent Group updated")
    }
  }

  const handleDelete = (id: string) => {
    setAgentGroupToDelete(id)
  }

  const confirmDelete = () => {
    if (agentGroupToDelete) {
      removeAgentGroup(agentGroupToDelete)
      if (selectedAgentGroupId === agentGroupToDelete) {
        setSelectedAgentGroupId(null)
      }
      setAgentGroupToDelete(null)
      toast.success("Agent Group deleted")
    }
  }

  const handleDuplicate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const group = agentGroups.find((g) => g.id === id)
    if (!group) return
    duplicateAgentGroup(group)
    toast.success("Agent Group duplicated")
  }

  const handleExport = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const group = agentGroups.find((g) => g.id === id)
    if (!group) return
    exportAgentGroup(group)
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleBulkExport = () => {
    if (!agentGroups.length) return
    const blob = new Blob([JSON.stringify(agentGroups, null, 2)], {
      type: "application/json",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "agent-groups.json"
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const parsed = JSON.parse(text)

      if (Array.isArray(parsed)) {
        const validGroups = parsed
          .filter(
            (w) =>
              typeof w === "object" &&
              w !== null &&
              typeof w.name === "string"
          )
          .map((group) => ({
            ...group,
            id: crypto.randomUUID(),
            name: `${group.name} (Imported)`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })) as AgentGroup[]

        if (validGroups.length > 0) {
          setAgentGroups([...agentGroups, ...validGroups])
          toast.success(`Imported ${validGroups.length} agent groups successfully`)
        } else {
          toast.error("No valid agent groups found in array.")
        }
      } else {
        importAgentGroup(parsed)
        toast.success("Agent Group imported successfully")
      }
    } catch (error) {
      console.error(error)
      toast.error("Failed to read agent group file")
    } finally {
      // Reset input
      if (e.target) e.target.value = ""
    }
  }

  type SearchableAgentGroup = AgentGroup & { _searchIndex: string }

  const searchableAgentGroups: SearchableAgentGroup[] = useMemo(() => {
    return agentGroups.map((group) => ({
      ...group,
      _searchIndex: (group.name + " " + (group.description || "")).toLowerCase(),
    }))
  }, [agentGroups])

  const filteredAgentGroups = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableAgentGroups.filter((group) => group._searchIndex.includes(query))
  }, [searchableAgentGroups, searchQuery])

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-6 p-0">
      {/* Sidebar List */}
      <div className="flex w-80 flex-shrink-0 flex-col gap-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold tracking-tight">Agent Groups</h1>
          <div className="flex gap-1">
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept=".json"
              onChange={handleFileChange}
            />
            <Button size="icon" variant="ghost" onClick={handleImportClick} title="Import Agent Group">
              <Upload className="h-4 w-4" />
              <span className="sr-only">Import Agent Group</span>
            </Button>
            <Button size="icon" variant="ghost" onClick={handleBulkExport} title="Export Agent Groups" disabled={agentGroups.length === 0}>
              <Download className="h-4 w-4" />
              <span className="sr-only">Export Agent Groups</span>
            </Button>
            <Button size="sm" onClick={handleCreate}>
              <Plus className="mr-2 h-4 w-4" />
              New
            </Button>
          </div>
        </div>

        {agentGroups.length > 0 && (
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search agent groups..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 w-full"
            />
          </div>
        )}

        <div className="flex-1 space-y-2 overflow-y-auto pr-2">
          {agentGroups.length === 0 && !isCreating && (
            <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
              <Bot className="mx-auto mb-2 h-8 w-8 opacity-50" />
              <p className="text-sm">No agent groups yet.</p>
              <Button variant="link" size="sm" onClick={handleCreate} className="text-primary">
                Create your first agent group
              </Button>
            </div>
          )}

          {isCreating && (
            <div className="rounded-xl border bg-primary/10 border-primary/20 p-3 cursor-pointer">
              <div className="font-medium text-primary">New Agent Group (Draft)</div>
              <div className="mt-1 text-xs text-muted-foreground">Unsaved changes</div>
            </div>
          )}

          {filteredAgentGroups.map((group) => (
            <div
              key={group.id}
              onClick={() => handleSelect(group.id)}
              className={`group relative cursor-pointer rounded-xl border p-3 transition-all ${
                selectedAgentGroupId === group.id
                  ? "border-primary/50 bg-accent shadow-sm"
                  : "bg-card hover:bg-accent/50"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="truncate pr-12 font-medium">{group.name}</div>
                <CheckCircle2 className="mt-1 h-3 w-3 text-primary" />
              </div>
              <div className="mt-1 truncate text-xs text-muted-foreground pr-12">{group.description}</div>

              <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-all group-hover:opacity-100">
                <button
                  type="button"
                  aria-label="Export agent group"
                  onClick={(e) => handleExport(group.id, e)}
                  className="rounded-lg p-1.5 hover:bg-primary/20 hover:text-primary"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Duplicate agent group"
                  onClick={(e) => handleDuplicate(group.id, e)}
                  className="rounded-lg p-1.5 hover:bg-primary/20 hover:text-primary"
                >
                  <CopyPlus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Delete agent group"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleDelete(group.id)
                  }}
                  className="rounded-lg p-1.5 hover:bg-destructive/20 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          {filteredAgentGroups.length === 0 && agentGroups.length > 0 && !isCreating && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No agent groups found matching "{searchQuery}"
            </div>
          )}
        </div>
      </div>

      <Dialog open={!!agentGroupToDelete} onOpenChange={(open) => !open && setAgentGroupToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Agent Group</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this agent group? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAgentGroupToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Editor Area */}
      {selectedAgentGroupId || isCreating ? (
        <div className="flex flex-1 flex-col gap-4 overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b bg-muted/40 p-4">
             <div className="flex-1 text-lg font-medium">Agent Group Configuration</div>
             <Button size="sm" onClick={handleSave}>
               <Save className="mr-2 h-4 w-4" />
               Save
             </Button>
          </div>
          <div className="flex-1 overflow-auto p-4 space-y-4">
             <div>
                <label className="mb-1 block text-sm font-medium">Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} />
             </div>
             <div>
                <label className="mb-1 block text-sm font-medium">Description</label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} />
             </div>
             <div>
                <label className="mb-1 block text-sm font-medium">Framework</label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                  value={framework}
                  onChange={(e) => setFramework(e.target.value as any)}
                >
                  <option value="LangGraph">LangGraph</option>
                  <option value="CrewAI">CrewAI</option>
                  <option value="AutoGen">AutoGen</option>
                  <option value="Custom">Custom</option>
                </select>
             </div>
             <div>
                <label className="mb-1 block text-sm font-medium">Capabilities (comma separated)</label>
                <Input value={capabilities} onChange={(e) => setCapabilities(e.target.value)} />
             </div>
             <div>
                <label className="mb-1 block text-sm font-medium">Endpoint</label>
                <Input value={endpoint} onChange={(e) => setEndpoint(e.target.value)} />
             </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed bg-muted/10 text-muted-foreground">
          <Bot className="mb-4 h-16 w-16 opacity-20" />
          <p>Select an agent group to edit or create a new one.</p>
        </div>
      )}
    </div>
  )
}
