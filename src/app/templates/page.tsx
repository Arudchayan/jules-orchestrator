"use client"

import { Copy, CopyPlus, Download, Layers, Plus, Search, Trash2, Upload, Edit } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useAppStore, type Template } from "@/lib/store"
import { exportTemplate, importTemplate } from "@/lib/data-management"

export default function TemplatesPage() {
  const { templates, addTemplate, removeTemplate, setTemplates, updateTemplate } = useAppStore()
  const [isCreating, setIsCreating] = useState(false)
  const [name, setName] = useState("")
  const [prompt, setPrompt] = useState("")
  const [category, setCategory] = useState("Uncategorized")

  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)
  const [editName, setEditName] = useState("")
  const [editPrompt, setEditPrompt] = useState("")
  const [editCategory, setEditCategory] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("All")
  const [searchQuery, setSearchQuery] = useState("")
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const normalizedTemplates = useMemo(
    () =>
      templates.map((template) => ({
        ...template,
        category: template.category?.trim() || "Uncategorized",
      })),
    [templates]
  )

  const categories = useMemo(() => {
    const unique = new Set(
      normalizedTemplates.map((template) => template.category ?? "Uncategorized")
    )
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  }, [normalizedTemplates])

  type SearchableTemplate = Template & { _searchIndex: string }
  const searchableTemplates: SearchableTemplate[] = useMemo(() => {
    return normalizedTemplates.map((template) => ({
      ...template,
      _searchIndex: (template.name + " " + (template.prompt || "")).toLowerCase()
    }))
  }, [normalizedTemplates])

  const filteredTemplates = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableTemplates.filter((template) => {
      const matchesCategory = selectedCategory === "All" || template.category === selectedCategory
      const matchesSearch = template._searchIndex.includes(query)
      return matchesCategory && matchesSearch
    })
  }, [searchableTemplates, selectedCategory, searchQuery])

  const handleCreate = () => {
    if (!name || !prompt) return
    const newTemplate: Template = {
      id: crypto.randomUUID(),
      name,
      prompt,
      category: category.trim() || "Uncategorized",
    }
    addTemplate(newTemplate)
    setName("")
    setPrompt("")
    setCategory("Uncategorized")
    setIsCreating(false)
  }

  const handleCopy = (template: Template) => {
    navigator.clipboard.writeText(template.prompt)
  }

  const handleDuplicate = (template: Template) => {
    const newTemplate: Template = {
      ...template,
      id: crypto.randomUUID(),
      name: `${template.name} (Copy)`,
    }
    addTemplate(newTemplate)
  }

  const handleExport = () => {
    if (!templates.length) return
    const blob = new Blob([JSON.stringify(templates, null, 2)], {
      type: "application/json",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "templates.json"
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()

      // Try single template import first
      const result = importTemplate(text)
      if (result.success) {
        toast.success(result.message)
        if (event.target) event.target.value = ""
        return
      }

      // Fallback to old array import if not a single template
      const parsed = JSON.parse(text) as Template[]
      if (Array.isArray(parsed)) {
        const normalized = parsed
            .filter((template) => template && template.name && template.prompt)
            .map((template) => ({
              id: template.id ?? crypto.randomUUID(),
              name: template.name,
              prompt: template.prompt,
              category: template.category ?? "Uncategorized",
              sourceId: template.sourceId,
              branch: template.branch,
            }))
        setTemplates(normalized)
        toast.success("Templates array imported successfully.")
      } else {
        toast.error("Import failed. Please upload a valid templates JSON file.")
      }
    } catch (error) {
      console.error("Failed to import templates", error)
      toast.error("Import failed. Please upload a valid templates JSON file.")
    } finally {
      if (event.target) event.target.value = ""
    }
  }

  const handleExportSingle = (template: Template) => {
    exportTemplate(template)
  }

  const startEditing = (template: Template) => {
    setEditingTemplate(template)
    setEditName(template.name)
    setEditPrompt(template.prompt)
    setEditCategory(template.category ?? "Uncategorized")
  }

  const handleEdit = () => {
    if (!editingTemplate || !editName || !editPrompt) return
    updateTemplate(editingTemplate.id, {
      name: editName,
      prompt: editPrompt,
      category: editCategory.trim() || "Uncategorized",
    })
    setEditingTemplate(null)
  }

  return (
    <div className="flex flex-col gap-6 p-0">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Templates</h1>
          <p className="mt-1 text-sm text-muted-foreground">Reusable prompts</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImport}
          />
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mr-2 h-4 w-4" />
            Import
          </Button>
          <Button
            variant="outline"
            onClick={handleExport}
            disabled={!templates.length}
          >
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button onClick={() => setIsCreating(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Template
          </Button>
        </div>
      </div>

      {/* Create Form */}
      {isCreating && (
        <Card className="border-primary/50">
          <CardHeader>
            <CardTitle>Create Template</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="Template name..."
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <div className="space-y-2">
              <label className="text-sm font-medium">Category</label>
              <Input
                list="template-categories"
                placeholder="e.g., Debugging"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
              <datalist id="template-categories">
                {categories.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </div>
            <Textarea
              placeholder="Prompt template..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="min-h-[150px]"
            />
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setIsCreating(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={!name || !prompt}>
                Create
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Templates Grid */}
      {normalizedTemplates.length > 0 ? (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search templates..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full md:w-[300px]"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={selectedCategory === "All" ? "default" : "outline"}
              onClick={() => setSelectedCategory("All")}
            >
              All
            </Button>
            {categories.map((option) => (
              <Button
                key={option}
                size="sm"
                variant={selectedCategory === option ? "default" : "outline"}
                onClick={() => setSelectedCategory(option)}
              >
                {option}
              </Button>
            ))}
          </div>
          {filteredTemplates.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-sm text-muted-foreground">
                  No templates in this category yet.
                </p>
              </CardContent>
            </Card>
          ) : selectedCategory === "All" ? (
            <div className="space-y-6">
              {categories.map((option) => {
                const categoryTemplates = searchableTemplates.filter(
                  (template) => template.category === option
                )
                if (!categoryTemplates.length) return null
                return (
                  <div key={option} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-semibold">{option}</h2>
                      <span className="text-xs text-muted-foreground">
                        {categoryTemplates.length} template
                        {categoryTemplates.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {categoryTemplates.map((template) => (
                        <Card
                          key={template.id}
                          className="group hover:border-primary/50 transition-all"
                        >
                          <CardContent className="p-3 md:p-5">
                            <div className="flex items-start justify-between mb-3">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10">
                                  <Layers className="h-5 w-5 text-accent" />
                                </div>
                                <div>
                                  <h3 className="font-medium">{template.name}</h3>
                                  <p className="text-xs text-muted-foreground">
                                    {template.category}
                                  </p>
                                </div>
                              </div>
                              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Edit template: ${template.name}`}
                                  onClick={() => startEditing(template)}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Export template: ${template.name}`}
                                  onClick={() => handleExportSingle(template)}
                                >
                                  <Download className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Duplicate template: ${template.name}`}
                                  onClick={() => handleDuplicate(template)}
                                >
                                  <CopyPlus className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Copy template prompt: ${template.name}`}
                                  onClick={() => handleCopy(template)}
                                >
                                  <Copy className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-destructive hover:text-destructive"
                                  aria-label={`Delete template: ${template.name}`}
                                  onClick={() => removeTemplate(template.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                            <p className="text-sm text-muted-foreground line-clamp-3">
                              {template.prompt}
                            </p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTemplates.map((template) => (
                <Card
                  key={template.id}
                  className="group hover:border-primary/50 transition-all"
                >
                  <CardContent className="p-3 md:p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10">
                          <Layers className="h-5 w-5 text-accent" />
                        </div>
                        <div>
                          <h3 className="font-medium">{template.name}</h3>
                          <p className="text-xs text-muted-foreground">{template.category}</p>
                        </div>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit template: ${template.name}`}
                          onClick={() => startEditing(template)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Export template: ${template.name}`}
                          onClick={() => handleExportSingle(template)}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Duplicate template: ${template.name}`}
                          onClick={() => handleDuplicate(template)}
                        >
                          <CopyPlus className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Copy template prompt: ${template.name}`}
                          onClick={() => handleCopy(template)}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          aria-label={`Delete template: ${template.name}`}
                          onClick={() => removeTemplate(template.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-3">
                      {template.prompt}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : !isCreating ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Layers className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <p className="text-muted-foreground mb-4">No templates yet</p>
            <p className="text-sm text-muted-foreground/80 max-w-md mx-auto mb-6">
              Save frequently used prompts as templates to quickly start new sessions.
            </p>
            <Button onClick={() => setIsCreating(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Your First Template
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* Edit Dialog */}
      <Dialog open={!!editingTemplate} onOpenChange={(open) => !open && setEditingTemplate(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Template</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <Input
              placeholder="Template name..."
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
            <div className="space-y-2">
              <label className="text-sm font-medium">Category</label>
              <Input
                list="template-categories"
                placeholder="e.g., Debugging"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
              />
            </div>
            <Textarea
              placeholder="Prompt template..."
              value={editPrompt}
              onChange={(e) => setEditPrompt(e.target.value)}
              className="min-h-[150px]"
            />
            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={() => setEditingTemplate(null)}>
                Cancel
              </Button>
              <Button onClick={handleEdit} disabled={!editName || !editPrompt}>
                Save Changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
