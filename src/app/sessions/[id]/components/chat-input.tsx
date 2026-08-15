"use client"

import { Send } from "lucide-react"
import { useEffect, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { analyzePromptRisk } from "@/modules/adversarial"
import { ShieldAlert } from "lucide-react"

const REPLY_TEMPLATES_KEY = "session-reply-templates:v1"
const MAX_REPLY_TEMPLATES = 5

interface ChatInputProps {
  value: string
  onChange: (val: string) => void
  onSend: () => void
  isPending?: boolean
  disabled?: boolean
  mode?: "default" | "feedback"
  latestQuestion?: string
}

function readReplyTemplates(): string[] {
  try {
    const raw = window.localStorage.getItem(REPLY_TEMPLATES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
  } catch {
    return []
  }
}

function storeReplyTemplate(template: string) {
  const trimmed = template.trim()
  if (!trimmed) return
  const next = [trimmed, ...readReplyTemplates().filter((item) => item !== trimmed)].slice(0, MAX_REPLY_TEMPLATES)
  window.localStorage.setItem(REPLY_TEMPLATES_KEY, JSON.stringify(next))
}

function truncateTemplate(value: string) {
  return value.length > 72 ? `${value.slice(0, 69)}...` : value
}

export function ChatInput({
  value,
  onChange,
  onSend,
  isPending,
  disabled,
  mode = "default",
  latestQuestion,
}: ChatInputProps) {
  const [templates, setTemplates] = useState<string[]>([])
  const [shieldBypassed, setShieldBypassed] = useState(false)
  const suggestions = useMemo(() => templates.slice(0, 3), [templates])
  const shieldFindings = useMemo(() => {
    const trimmed = value.trim()
    if (!trimmed) return []
    return analyzePromptRisk(trimmed).filter(
      (finding) => finding.severity === "critical" || finding.severity === "high",
    )
  }, [value])

  useEffect(() => {
    setTemplates(readReplyTemplates())
  }, [])

  useEffect(() => {
    setShieldBypassed(false)
  }, [value])

  const handleSend = () => {
    const trimmed = value.trim()
    if (!trimmed || disabled || isPending) return
    if (shieldFindings.length > 0 && !shieldBypassed) return
    storeReplyTemplate(trimmed)
    setTemplates(readReplyTemplates())
    onSend()
  }

  return (
    <div className="sticky bottom-0 z-10 shrink-0 border-t border-border/70 bg-background/95 px-3 py-3 shadow-[0_-10px_30px_rgba(15,23,42,0.08)] backdrop-blur md:px-4 lg:px-6">
      {shieldFindings.length > 0 && !shieldBypassed ? (
        <div className="mx-auto mb-2 max-w-5xl rounded-2xl border border-warning/40 bg-warning/8 p-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Prompt shield</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                This message contains {shieldFindings.length} high-risk pattern
                {shieldFindings.length === 1 ? "" : "s"}:
              </p>
              <ul className="mt-1.5 space-y-1">
                {shieldFindings.slice(0, 3).map((finding) => (
                  <li key={finding.id} className="flex gap-2 text-xs leading-5 text-muted-foreground">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-warning" aria-hidden />
                    <span>
                      <span className="font-medium text-foreground">{finding.title}</span>
                      <span> - {finding.remediation}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 rounded-full text-xs"
                onClick={() => setShieldBypassed(true)}
              >
                Send anyway
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 rounded-full text-xs"
                onClick={() => onChange("")}
              >
                Clear
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {latestQuestion ? (
        <div className="mx-auto mb-2 max-w-5xl rounded-xl border border-amber-200/70 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/25 dark:text-amber-100">
          <span className="font-semibold">Jules asked: </span>
          <span className="line-clamp-2">{latestQuestion}</span>
        </div>
      ) : null}
      {suggestions.length > 0 ? (
        <div className="mx-auto mb-2 flex max-w-5xl flex-wrap gap-2">
          {suggestions.map((template) => (
            <Button
              key={template}
              type="button"
              variant="outline"
              size="sm"
              className="h-7 rounded-full px-3 text-xs"
              onClick={() => onChange(template)}
            >
              {truncateTemplate(template)}
            </Button>
          ))}
        </div>
      ) : null}
      <div className="mx-auto flex max-w-5xl gap-3 rounded-2xl border border-border/70 bg-muted/40 p-2 shadow-token-sm backdrop-blur-sm">
        <Input
          id="session-chat-composer"
          placeholder={mode === "feedback" ? "Send feedback to continue this session..." : "Ask Jules for changes or provide feedback..."}
          aria-label="Chat message"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault()
              handleSend()
            }
          }}
          className="h-12 flex-1 border-none bg-transparent px-4 text-base shadow-none focus-visible:ring-0"
          disabled={disabled || isPending}
        />

        <Button
          onClick={handleSend}
          disabled={!value || disabled || isPending}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-token-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          {isPending ? (
            <Spinner className="h-4 w-4" label="Sending..." />
          ) : (
            <Send className="h-5 w-5" />
          )}
          <span className="sr-only">{mode === "feedback" ? "Send feedback to continue" : "Send message"}</span>
        </Button>
      </div>
    </div>
  )
}
