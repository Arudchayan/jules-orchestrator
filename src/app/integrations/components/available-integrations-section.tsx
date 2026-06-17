"use client"

import { Plug } from "lucide-react"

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
                return (
                  <button
                    key={type.type}
                    type="button"
                    disabled={isConnected}
                    className={`w-full rounded-xl border bg-card text-left transition-all hover:border-primary/50 ${isConnected ? "opacity-50" : ""}`}
                    onClick={() => {
                      if (!isConnected) {
                        onChooseType(type.type, type.name)
                      }
                    }}
                  >
                    <CardContent className="p-5">
                      <div className="flex items-start gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br">
                          <IconComponent className="h-6 w-6 text-foreground" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-medium">{type.name}</h3>
                            {isConnected && (
                              <Badge variant="secondary" className="text-[10px]">
                                Connected
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">{type.description}</p>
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
