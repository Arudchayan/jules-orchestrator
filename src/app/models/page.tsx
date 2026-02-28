"use client"

import {
  Bot,
  Brain,
  Check,
  Cpu,
  Info,
  Settings2,
  Sparkles,
  X,
  Zap,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAppStore } from "@/lib/store"
import { cn } from "@/lib/utils"

const PROVIDER_ICONS: Record<string, React.ElementType> = {
  OpenAI: Sparkles,
  Anthropic: Brain,
  Google: Zap,
  Meta: Bot,
  Mistral: Cpu,
}

const PROVIDER_COLORS: Record<string, string> = {
  OpenAI: "from-emerald-500 to-teal-600 shadow-lg",
  Anthropic: "from-amber-500 to-orange-600 shadow-lg",
  Google: "from-indigo-500 to-blue-600 shadow-lg",
  Meta: "from-blue-500 to-cyan-600 shadow-lg",
  Mistral: "from-purple-500 to-pink-600 shadow-lg",
}

export default function ModelsPage() {
  const { models, updateModel, setDefaultModel } = useAppStore()

  return (
    <div className="flex flex-col gap-6 p-0">
      {/* Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">AI Models</h1>
        <p className="text-sm md:text-base text-muted-foreground mt-1">Configure and manage the language models used for orchestration</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {models.map((model) => {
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
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Badge variant={model.isEnabled ? "default" : "secondary"}>
                      {model.isEnabled ? "Active" : "Inactive"}
                    </Badge>
                    {model.isDefault && (
                      <Badge variant="outline" className="border-primary text-primary">
                        Default
                      </Badge>
                    )}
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
                    <div className="flex items-center text-xs text-emerald-500 font-medium">
                      <Check className="mr-1 h-4 w-4" /> Primary
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}

        {/* Coming Soon Card */}
        <Card className="flex items-center justify-center border-dashed bg-transparent py-12">
          <CardContent className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Settings2 className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">Connect more models in settings</p>
          </CardContent>
        </Card>
      </div>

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
