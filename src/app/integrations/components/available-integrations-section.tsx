"use client"

import { ArrowRight, Check, Plug } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CardContent } from "@/components/ui/card"

import { CATEGORY_ICONS, getIntegrationIcon } from "../integration-catalog"
import type { Integration, IntegrationTypeDefinition } from "../types"

type AvailableIntegrationsSectionProps = {
  groupedByCategory: Record<string, IntegrationTypeDefinition[]>
  integrations: Integration[]
  categoryFilter: string
  onClearFilters: () => void
  onChooseType: (type: string, defaultName: string) => void
}

const CATEGORY_ACCENTS: Record<string, string> = {
  notification: "border-info/30 bg-info/10 text-info",
  ci: "border-warning/30 bg-warning/10 text-warning",
  issue: "border-success/30 bg-success/10 text-success",
}

export function AvailableIntegrationsSection({
  groupedByCategory,
  integrations,
  categoryFilter,
  onClearFilters,
  onChooseType,
}: AvailableIntegrationsSectionProps) {
  if (Object.keys(groupedByCategory).length === 0) {
    if (categoryFilter === "all") return null

    return (
      <div className="rounded-lg border border-dashed p-6 text-center">
        <p className="text-sm font-medium">No integrations in this category match the current search.</p>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onClearFilters}>
          Clear filters
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Available Integrations</h2>

      {Object.entries(groupedByCategory).map(([category, types]) => {
        const Icon = CATEGORY_ICONS[category] || Plug
        return (
          <div key={category} className="space-y-3">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Icon className="h-4 w-4" />
              <span className="text-sm font-medium uppercase tracking-wider">
                {category.replace(/_/g, " ")}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {types.map((type) => {
                const isConnected = integrations.some((i) => i.type === type.type)
                const IconComponent = getIntegrationIcon(type.type)
                const accent = CATEGORY_ACCENTS[category] ?? "border-primary/30 bg-primary/10 text-primary"
                return (
                  <button
                    key={type.type}
                    type="button"
                    disabled={isConnected}
                    className={`card-hover-lift group w-full rounded-2xl border bg-card-gradient text-left shadow-token-sm ${
                      isConnected ? "opacity-55" : "hover:border-primary/40"
                    }`}
                    onClick={() => {
                      if (!isConnected) {
                        onChooseType(type.type, type.name)
                      }
                    }}
                  >
                    <CardContent className="p-5">
                      <div className="flex items-start gap-3">
                        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border shadow-token-sm ${accent}`}>
                          <IconComponent className="h-6 w-6" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-medium">{type.name}</h3>
                            {isConnected && (
                              <Badge variant="secondary" className="gap-1 text-[10px]">
                                <Check className="h-3 w-3" aria-hidden />
                                Connected
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">{type.description}</p>
                          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                            {isConnected ? "Configure in settings" : "Connect integration"}
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
