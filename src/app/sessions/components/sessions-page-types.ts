import type { Session } from "@/lib/jules-api"

export type SearchableSession = Session & {
  _searchIndex: string
  _createTimeMs: number
}
