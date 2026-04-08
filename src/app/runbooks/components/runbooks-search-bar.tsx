"use client"

import { Search } from "lucide-react"

import { Input } from "@/components/ui/input"

type RunbooksSearchBarProps = {
  value: string
  onChange: (value: string) => void
}

export function RunbooksSearchBar({ value, onChange }: RunbooksSearchBarProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search runbooks..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="pl-9 w-full md:w-[300px]"
        />
      </div>
    </div>
  )
}
