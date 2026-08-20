"use client"

import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export function SessionHeader() {
  return (
    <div className="flex items-center gap-4">
      <Button variant="ghost" size="icon" asChild>
        <Link href="/inbox">
          <ArrowLeft className="h-5 w-5" />
          <span className="sr-only">Back to sessions</span>
        </Link>
      </Button>
      <div>
        <h1 className="text-3xl font-bold tracking-tight">New Session</h1>
        <p className="text-muted-foreground mt-1">Create a new coding task for Jules</p>
      </div>
    </div>
  )
}
