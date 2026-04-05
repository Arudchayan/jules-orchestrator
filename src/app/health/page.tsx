"use client"

import { Suspense } from "react"

import { Skeleton } from "@/components/ui/skeleton"

import { CodebaseHealthContent } from "./codebase-health-content"

function HealthPageSkeleton() {
  return (
    <div className="space-y-6 p-4 md:p-6" aria-busy="true" aria-label="Loading health">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-4 w-full max-w-xl" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  )
}

export default function CodebaseHealthPage() {
  return (
    <Suspense fallback={<HealthPageSkeleton />}>
      <CodebaseHealthContent />
    </Suspense>
  )
}
