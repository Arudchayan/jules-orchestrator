"use client"

import { Sparkles } from "lucide-react"

interface Template {
  id: string
  name: string
  prompt: string
}

interface QuickStartTemplatesProps {
  templates: Template[]
  setPrompt: (value: string) => void
  setTitle: (value: string) => void
  currentTitle: string
}

export function QuickStartTemplates({
  templates,
  setPrompt,
  setTitle,
  currentTitle,
}: QuickStartTemplatesProps) {
  if (templates.length === 0) return null

  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-sm font-medium">
        <Sparkles className="h-4 w-4 text-accent" />
        Quick Start Templates
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {templates.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setPrompt(t.prompt)
              if (!currentTitle) setTitle(t.name)
            }}
            className="group rounded-xl border bg-card p-4 text-left transition-all hover:bg-accent hover:shadow-md"
          >
            <h3 className="text-sm font-semibold transition-colors group-hover:text-primary">
              {t.name}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
              {t.prompt}
            </p>
          </button>
        ))}
      </div>
    </div>
  )
}
