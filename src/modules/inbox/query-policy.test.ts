import { describe, expect, it } from "vitest"

import {
  INBOX_CARD_GC_TIME_MS,
  INBOX_CARD_QUERY_POLICY,
  INBOX_CARD_STALE_TIME_MS,
} from "./query-policy"

describe("inbox query policy", () => {
  it("keeps inbox card freshness shorter than cache retention", () => {
    expect(INBOX_CARD_STALE_TIME_MS).toBe(15_000)
    expect(INBOX_CARD_GC_TIME_MS).toBe(5 * 60 * 1000)
    expect(INBOX_CARD_QUERY_POLICY).toEqual({
      staleTime: INBOX_CARD_STALE_TIME_MS,
      gcTime: INBOX_CARD_GC_TIME_MS,
    })
    expect(INBOX_CARD_QUERY_POLICY.staleTime).toBeLessThan(INBOX_CARD_QUERY_POLICY.gcTime)
  })
})
