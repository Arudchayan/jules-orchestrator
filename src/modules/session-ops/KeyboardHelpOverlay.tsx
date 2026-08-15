"use client"

import { Keyboard, X } from "lucide-react"
import { useEffect, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  getSessionOpsShortcut,
  isEditableTarget,
  SESSION_OPS_KEYBOARD_SHORTCUTS,
} from "./keyboard-map"

interface KeyboardHelpOverlayProps {
  canApprovePlan?: boolean
  externalUrl?: string
  onApprovePlan?: () => void
  onFocusReply?: () => void
}

export function KeyboardHelpOverlay({
  canApprovePlan = false,
  externalUrl,
  onApprovePlan,
  onFocusReply,
}: KeyboardHelpOverlayProps) {
  const [isOpen, setIsOpen] = useState(false)
  const shortcuts = useMemo(() => SESSION_OPS_KEYBOARD_SHORTCUTS, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && isOpen) {
        event.preventDefault()
        setIsOpen(false)
        return
      }

      if (document.querySelector('[role="dialog"]') && !isOpen) return

      if (isEditableTarget(event.target)) return

      const shortcut = getSessionOpsShortcut(event, { canApprovePlan })
      if (!shortcut) return

      event.preventDefault()

      switch (shortcut) {
        case "toggleHelp":
          setIsOpen((current) => !current)
          break
        case "focusReply":
          onFocusReply?.()
          break
        case "approvePlan":
          onApprovePlan?.()
          break
        case "openExternal":
          if (externalUrl) {
            window.open(externalUrl, "_blank", "noopener,noreferrer")
          }
          break
        default: {
          const exhaustive: never = shortcut
          return exhaustive
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [canApprovePlan, externalUrl, isOpen, onApprovePlan, onFocusReply])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-background/70 px-4 py-16 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-keyboard-help-title"
    >
      <Card className="w-full max-w-lg border-border/80 shadow-2xl">
        <CardContent className="p-0">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <div className="flex items-center gap-2">
              <Keyboard className="h-5 w-5 text-primary" />
              <h2 id="session-keyboard-help-title" className="text-base font-semibold">
                Session shortcuts
              </h2>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setIsOpen(false)}
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Close keyboard help</span>
            </Button>
          </div>
          <div className="space-y-2 p-5">
            {shortcuts.map((shortcut) => (
              <div
                key={shortcut.key}
                className="grid grid-cols-[3rem_1fr] gap-3 rounded-lg border border-border/60 bg-muted/30 p-3"
              >
                <kbd className="flex h-9 min-w-9 items-center justify-center rounded-md border bg-background px-2 font-mono text-sm font-semibold shadow-sm">
                  {shortcut.key}
                </kbd>
                <div>
                  <p className="text-sm font-medium">{shortcut.label}</p>
                  <p className="text-xs text-muted-foreground">{shortcut.description}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
