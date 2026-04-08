import { Search } from "lucide-react"

import { Input } from "@/components/ui/input"

export function HealthRepoSearch({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="relative flex-1">
      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
      <Input
        placeholder="Search repositories..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full pl-9 md:w-[300px]"
      />
    </div>
  )
}
