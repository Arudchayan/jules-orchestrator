import { type Workflow } from "@/lib/store"

export type SearchableWorkflow = Workflow & {
  _searchIndex: string
}
