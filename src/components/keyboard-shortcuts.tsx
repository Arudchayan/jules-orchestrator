"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Monitor } from "lucide-react"

import { isTypingInInput } from "@/lib/utils"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"

const SHORTCUTS = [
  { key: "?", description: "Show keyboard shortcuts" },
  { key: "c", description: "Create new session" },
  { key: "w", description: "Go to workflows" },
  { key: "s", description: "Go to sessions" },
  { key: "d", description: "Go to dashboard" },
  { key: "/", description: "Open quick search" },
]

export function KeyboardShortcuts() {
  const [open, setOpen] = React.useState(false)
  const router = useRouter()

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingInInput(e)) return
      if (document.querySelector('[role="dialog"]')) return

      // Ignore single-character shortcuts if a modal dialog is open (e.g. Command Menu)
      if (document.querySelector('[role="dialog"]')) return

      switch (e.key) {
        case "?":
          e.preventDefault()
          setOpen((o) => !o)
          break
        case "c":
          e.preventDefault()
          router.push("/sessions/new")
          break
        case "w":
          e.preventDefault()
          router.push("/workflows")
          break
        case "s":
          e.preventDefault()
          router.push("/sessions")
          break
        case "d":
          e.preventDefault()
          router.push("/")
          break
        case "/":
          e.preventDefault()
          const event = new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true })
          document.dispatchEvent(event)
          break
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [router])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md sm:max-w-md p-0 overflow-hidden bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <DialogHeader className="px-6 py-4 border-b border-border/60">
          <DialogTitle className="flex items-center gap-2">
            <Monitor className="h-5 w-5 text-primary" />
            Keyboard Shortcuts
          </DialogTitle>
          <DialogDescription className="sr-only">
            List of available keyboard shortcuts.
          </DialogDescription>
        </DialogHeader>
        <div className="p-4 grid gap-3">
          {SHORTCUTS.map((shortcut) => (
            <div key={shortcut.key} className="flex items-center justify-between px-2">
              <span className="text-sm text-muted-foreground">{shortcut.description}</span>
              <kbd className="inline-flex h-6 min-w-[24px] items-center justify-center rounded border border-border/70 bg-muted/50 px-1.5 font-mono text-[11px] font-medium text-foreground shadow-sm">
                {shortcut.key}
              </kbd>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
