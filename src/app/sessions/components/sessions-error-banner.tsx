"use client"

import { AlertCircle } from "lucide-react"

import { Button } from "@/components/ui/button"

type SessionsErrorBannerProps = {
  message: string
  onRetry: () => void
}

export function SessionsErrorBanner({ message, onRetry }: SessionsErrorBannerProps) {
  return (
    <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive">
      <div className="flex items-center gap-2 font-medium">
        <AlertCircle className="h-4 w-4" />
        Error loading sessions
      </div>
      <p className="mt-1 text-sm opacity-90">{message}</p>
      <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
        Retry
      </Button>
    </div>
  )
}
