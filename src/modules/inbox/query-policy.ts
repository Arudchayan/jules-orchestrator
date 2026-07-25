export const INBOX_CARD_STALE_TIME_MS = 15_000
export const INBOX_CARD_GC_TIME_MS = 5 * 60 * 1000

/**
 * React Query v5 policy for inbox card lists: keep cards fresh enough for
 * triage while retaining recent data through quick route/view changes.
 */
export const INBOX_CARD_QUERY_POLICY = {
  staleTime: INBOX_CARD_STALE_TIME_MS,
  gcTime: INBOX_CARD_GC_TIME_MS,
} as const
