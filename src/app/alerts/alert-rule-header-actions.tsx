import { CopyPlus, Download, Trash2 } from "lucide-react"
import type { MouseEvent } from "react"
import type { AlertRule } from "@/lib/store"
import { Button } from "@/components/ui/button"

type AlertRuleHeaderActionsProps = {
  rule: AlertRule
  onExport: (rule: AlertRule) => void
  onDuplicate: (rule: AlertRule, e: MouseEvent) => void
  onRemoveRule: (id: string) => void
}

export function AlertRuleHeaderActions({
  rule,
  onExport,
  onDuplicate,
  onRemoveRule,
}: AlertRuleHeaderActionsProps) {
  return (
    <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
      <Button
        size="icon"
        variant="ghost"
        className="text-muted-foreground hover:text-foreground"
        aria-label={`Export alert rule ${rule.name}`}
        onClick={() => onExport(rule)}
      >
        <Download className="h-4 w-4" />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="text-muted-foreground hover:text-primary"
        aria-label={`Duplicate alert rule ${rule.name}`}
        onClick={(e) => onDuplicate(rule, e)}
      >
        <CopyPlus className="h-4 w-4" />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="text-muted-foreground hover:text-destructive"
        aria-label="Remove rule"
        onClick={() => onRemoveRule(rule.id)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  )
}
