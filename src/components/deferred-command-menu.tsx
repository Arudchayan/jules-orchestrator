"use client"

import dynamic from "next/dynamic"
import * as React from "react"

import { isTypingInInput } from "@/lib/utils"

const CommandMenu = dynamic(
  () => import("@/components/command-menu").then((mod) => mod.CommandMenu),
  { ssr: false },
)

export function DeferredCommandMenu() {
  const [mounted, setMounted] = React.useState(false)
  const [initialOpen, setInitialOpen] = React.useState(false)

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        if (isTypingInInput(e)) return
        e.preventDefault()
        setMounted(true)
        setInitialOpen(true)
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  if (!mounted) return null

  return <CommandMenu initialOpen={initialOpen} />
}
