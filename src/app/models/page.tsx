"use client"

import {
  Bot,
  Brain,
  Check,
  CopyPlus,
  Cpu,
  Download,
  Info,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
  X,
  Zap,
} from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useAppStore } from "@/lib/store"
import { cn } from "@/lib/utils"
import { duplicateModel, exportModel, importModel } from "@/lib/data-management"

const PROVIDER_ICONS: Record<string, React.ElementType> = {
  OpenAI: Sparkles,
  Anthropic: Brain,
  Claude: Brain,
  Google: Zap,
  Meta: Bot,
  Llama: Bot,
  Mistral: Cpu,
}

const PROVIDER_COLORS: Record<string, string> = {
  OpenAI: "from-emerald-500 to-teal-600 shadow-lg",
  Anthropic: "from-amber-500 to-orange-600 shadow-lg",
  Claude: "from-amber-500 to-orange-600 shadow-lg",
  Google: "from-indigo-500 to-blue-600 shadow-lg",
  Meta: "from-blue-500 to-cyan-600 shadow-lg",
  Llama: "from-blue-500 to-cyan-600 shadow-lg",
  Mistral: "from-purple-500 to-pink-600 shadow-lg",
}

export default function ModelsPage() {
  const { models, updateModel, setDefaultModel, removeModel, setModels } = useAppStore()
  const [searchQuery, setSearchQuery] = useState("")
  const [modelToDelete, setModelToDelete] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDuplicate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const model = models.find((m) => m.id === id)
    if (!model) return

    const result = duplicateModel(model)
    if (result.success) {
      toast.success(result.message)
    } else {
      toast.error(result.message)
    }
  }

  const handleExport = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const model = models.find((m) => m.id === id)
    if (!model) return
    exportModel(model)
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()

      // Try single model import first
      const result = importModel(text)
      if (result.success) {
        toast.success(result.message)
        if (e.target) e.target.value = ""
        return
      }

      // Fallback to bulk import
      const parsed = JSON.parse(text) as typeof models
      if (Array.isArray(parsed)) {
        const normalized = parsed
            .filter((model) => model && model.name && model.provider)
            .map((model) => ({
                id: model.id ?? crypto.randomUUID(),
                provider: model.provider,
                name: model.name,
                description: model.description || "",
                isEnabled: typeof model.isEnabled === "boolean" ? model.isEnabled : false,
                isDefault: false, // Don't allow bulk overriding default model
                contextWindow: model.contextWindow || "Unknown",
            }))

        // Ensure only one model remains default if any
        setModels([...models, ...normalized])
        toast.success("Models array imported successfully.")
      } else {
        toast.error("Import failed. Please upload a valid models JSON file.")
      }
    } catch (error) {
      console.error("Failed to import models", error)
      toast.error("Import failed. Please upload a valid models JSON file.")
    } finally {
      if (e.target) e.target.value = ""
    }
  }

  const handleBulkExport = () => {
    if (!models.length) return
    const blob = new Blob([JSON.stringify(models, null, 2)], {
      type: "application/json",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "models.json"
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const confirmDelete = () => {
    if (modelToDelete) {
      removeModel(modelToDelete)
      toast.success("Model deleted")
      setModelToDelete(null)
    }
  }

  type SearchableModel = typeof models[0] & { _searchIndex: string }
  const searchableModels: SearchableModel[] = useMemo(() => {
    return models.map((model) => ({
      ...model,
      _searchIndex: (model.name + " " + (model.description || "") + " " + (model.provider || "")).toLowerCase()
    }))
  }, [models])

  const filteredModels = useMemo(() => {
    const query = searchQuery.toLowerCase()
    return searchableModels.filter((model) => model._searchIndex.includes(query))
  }, [searchableModels, searchQuery])

  return (
    <div className="flex flex-col gap-6 p-0">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">AI Models</h1>
          <p className="text-sm md:text-base text-muted-foreground mt-1">Configure and manage the language models used for orchestration</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept=".json"
            onChange={handleFileChange}
          />
          <Button variant="outline" onClick={handleImportClick}>
            <Upload className="mr-2 h-4 w-4" />
            Import
          </Button>
          <Button
            variant="outline"
            onClick={handleBulkExport}
            disabled={!models.length}
          >
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search models..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 w-full md:w-[300px]"
          />
        </div>
      </div>

      {filteredModels.length === 0 ? (
        <Card className="flex items-center justify-center border-dashed bg-transparent py-12">
          <CardContent className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Settings2 className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">No models found matching your search</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {filteredModels.map((model) => {
          const Icon = PROVIDER_ICONS[model.provider] || Bot
          const colorClass = PROVIDER_COLORS[model.provider]

          return (
            <Card
              key={model.id}
              className={cn(
                "group relative overflow-hidden transition-all duration-300 hover:border-primary/50 hover:shadow-lg",
                !model.isEnabled && "opacity-60 grayscale-[0.5]"
              )}
            >
              <CardContent className="p-4 md:p-6">
                {/* Header Info */}
                <div className="flex items-start justify-between mb-4">
                  <div className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br transition-transform group-hover:scale-110",
                    colorClass
                  )}>
                    <Icon className="h-6 w-6 text-foreground" />
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity absolute top-4 right-4 z-10">
                        <Button
                            variant="secondary"
                            size="icon"
                            className="h-7 w-7 bg-background/80 backdrop-blur-sm"
                            aria-label={`Export model: ${model.name}`}
                            onClick={(e) => handleExport(model.id, e)}
                        >
                            <Download className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                            variant="secondary"
                            size="icon"
                            className="h-7 w-7 bg-background/80 backdrop-blur-sm"
                            aria-label={`Duplicate model: ${model.name}`}
                            onClick={(e) => handleDuplicate(model.id, e)}
                        >
                            <CopyPlus className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                            variant="secondary"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:text-destructive bg-background/80 backdrop-blur-sm"
                            aria-label={`Delete model: ${model.name}`}
                            onClick={(e) => {
                                e.stopPropagation()
                                setModelToDelete(model.id)
                            }}
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                    </div>
                    <div className="flex gap-2 mr-2">
                        <Badge variant={model.isEnabled ? "default" : "secondary"}>
                        {model.isEnabled ? "Active" : "Inactive"}
                        </Badge>
                        {model.isDefault && (
                        <Badge variant="outline" className="border-primary text-primary bg-background">
                            Default
                        </Badge>
                        )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg font-bold group-hover:text-primary transition-colors">
                    {model.name}
                  </h3>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                    {model.provider}
                  </p>
                  <p className="text-sm text-muted-foreground line-clamp-2 min-h-[2.5rem]">
                    {model.description}
                  </p>
                </div>

                {/* Stats */}
                <div className="mt-6 grid grid-cols-2 gap-4 py-4 border-y">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold">Context Window</p>
                    <p className="text-sm font-medium">{model.contextWindow}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold">Latency</p>
                    <p className="text-sm font-medium">
                      {model.id.includes("gpt-4") ? "Low" : "Med"}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-6 flex items-center justify-between gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => updateModel(model.id, { isEnabled: !model.isEnabled })}
                  >
                    {model.isEnabled ? (
                      <><X className="mr-2 h-3.5 w-3.5" /> Disable</>
                    ) : (
                      <><Check className="mr-2 h-3.5 w-3.5" /> Enable</>
                    )}
                  </Button>
                  {!model.isDefault && model.isEnabled && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-primary hover:text-primary hover:bg-primary/10"
                      onClick={() => setDefaultModel(model.id)}
                    >
                      Set Default
                    </Button>
                  )}
                  {model.isDefault && (
                    <div className="flex items-center text-xs text-primary font-medium">
                      <Check className="mr-1 h-4 w-4" /> Primary
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}

        {/* Coming Soon Card */}
        </div>
      )}

      <Dialog open={!!modelToDelete} onOpenChange={(open) => !open && setModelToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete AI Model</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this model configuration? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setModelToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Info Section */}
      <div className="flex gap-4 rounded-2xl border bg-primary/5 p-4 md:p-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <Info className="h-5 w-5 text-primary" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-semibold">About Model Configuration</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            The models configured here are used by Jules to perform code analysis, plan generation, and task execution.
            Selecting a default model will apply it to all new sessions unless overridden in the session configuration.
          </p>
        </div>
      </div>
    </div>
  )
}
