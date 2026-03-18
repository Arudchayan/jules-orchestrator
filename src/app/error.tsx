"use client"
import { env } from "@/env";

import Link from "next/link"

import { AlertCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { env } from "@/env"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center gap-4 rounded-xl border border-destructive/40 bg-destructive/5 p-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertCircle className="h-6 w-6" />
      </div>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="text-sm text-foreground/80">We could not load this screen. Please try again.</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/">Go to dashboard</Link>
        </Button>
      </div>
      {env.NODE_ENV !== "production" ? (
        <p className="max-w-md text-left text-xs text-muted-foreground">{error.message}</p>
      ) : null}
    </div>
  )
}
