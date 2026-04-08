import type { RunbookStep } from "@/lib/store"

export function createEmptyStep(): RunbookStep {
  return {
    id: crypto.randomUUID(),
    title: "",
    detail: "",
  }
}
