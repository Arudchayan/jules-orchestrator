import type { ScheduledJob } from "@/lib/store"

export type SearchableJob = ScheduledJob & { _searchIndex: string }
