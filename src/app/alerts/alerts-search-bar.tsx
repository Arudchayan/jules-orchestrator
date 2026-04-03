import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"

type AlertsSearchBarProps = {
  searchQuery: string
  onSearchQueryChange: (value: string) => void
}

export function AlertsSearchBar({ searchQuery, onSearchQueryChange }: AlertsSearchBarProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search alert rules..."
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          className="w-full pl-9 md:w-[300px]"
        />
      </div>
    </div>
  )
}
