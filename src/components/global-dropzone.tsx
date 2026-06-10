"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { FileJson, UploadCloud } from "lucide-react"

import { logger } from "@/lib/client-logger"
import { autoDetectAndImport } from "@/lib/data-management"

export function GlobalDropzone() {
  const [isDragging, setIsDragging] = useState(false)
  const [_dragCounter, setDragCounter] = useState(0)

  useEffect(() => {
    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()

      setDragCounter((prev) => prev + 1)

      // Only show overlay for files
      if (e.dataTransfer?.types.includes("Files")) {
        setIsDragging(true)
      }
    }

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()

      setDragCounter((prev) => {
        const newCounter = prev - 1
        if (newCounter === 0) {
          setIsDragging(false)
        }
        return newCounter
      })
    }

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      // This is required to allow a drop
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = "copy"
      }
    }

    const handleDrop = async (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
      setDragCounter(0)

      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        const file = e.dataTransfer.files[0]

        // Simple check for json extension or mime type
        if (!file.name.endsWith('.json') && file.type !== 'application/json') {
          toast.error("Invalid file type. Please upload a .json file.")
          return
        }

        try {
          const text = await file.text()
          const result = autoDetectAndImport(text)

          if (result.success) {
            toast.success(result.message)
          } else {
            toast.error(result.message)
          }
        } catch (error) {
          logger.error({ error }, "Error reading file")
          toast.error("Failed to read file.")
        }
      }
    }

    window.addEventListener("dragenter", handleDragEnter)
    window.addEventListener("dragleave", handleDragLeave)
    window.addEventListener("dragover", handleDragOver)
    window.addEventListener("drop", handleDrop)

    return () => {
      window.removeEventListener("dragenter", handleDragEnter)
      window.removeEventListener("dragleave", handleDragLeave)
      window.removeEventListener("dragover", handleDragOver)
      window.removeEventListener("drop", handleDrop)
    }
  }, [])

  if (!isDragging) return null

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/80 backdrop-blur-sm pointer-events-none transition-all duration-200 ease-in-out animate-in fade-in">
      <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-primary bg-card/50 p-12 text-center shadow-2xl">
        <div className="flex items-center justify-center h-20 w-20 rounded-full bg-primary/10">
            <UploadCloud className="h-10 w-10 text-primary animate-bounce" />
        </div>
        <div className="space-y-2">
            <h2 className="text-2xl font-bold tracking-tight">Drop to Import</h2>
            <p className="text-muted-foreground flex items-center justify-center gap-2">
                <FileJson className="h-4 w-4" />
                Upload a Jules backup or individual JSON file
            </p>
        </div>
      </div>
    </div>
  )
}
