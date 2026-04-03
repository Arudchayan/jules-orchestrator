"use client"

import { Suspense } from "react"

import { Spinner } from "@/components/ui/spinner"

import { CodebaseHealthContent } from "./codebase-health-content"

export default function CodebaseHealthPage() {
  return (
    <Suspense fallback={<div className="flex justify-center p-12"><Spinner /></div>}>
      <CodebaseHealthContent />
    </Suspense>
  )
}
