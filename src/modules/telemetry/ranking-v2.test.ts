import { describe, expect, it } from "vitest"

import { adjustRankingWeights, DEFAULT_RANKING_V2_WEIGHTS } from "./ranking-v2"

describe("adjustRankingWeights", () => {
  it("boosts needs-you and stale weights when operators claim and open sessions in Jules", () => {
    const weights = adjustRankingWeights({ claims: 8, skips: 1, openInJules: 6 })

    expect(weights.needsYou).toBeGreaterThan(DEFAULT_RANKING_V2_WEIGHTS.needsYou)
    expect(weights.stale).toBeGreaterThan(DEFAULT_RANKING_V2_WEIGHTS.stale)
    expect(weights.skipPenalty).toBeLessThan(DEFAULT_RANKING_V2_WEIGHTS.skipPenalty)
  })

  it("lowers needs-you weight and raises skip penalty when operators mostly skip cards", () => {
    const weights = adjustRankingWeights({ claims: 1, skips: 8, openInJules: 1 })

    expect(weights.needsYou).toBeLessThan(DEFAULT_RANKING_V2_WEIGHTS.needsYou)
    expect(weights.skipPenalty).toBeGreaterThan(DEFAULT_RANKING_V2_WEIGHTS.skipPenalty)
  })

  it("returns stable defaults when no events have been observed", () => {
    expect(adjustRankingWeights({ claims: 0, skips: 0, openInJules: 0 })).toEqual(
      DEFAULT_RANKING_V2_WEIGHTS,
    )
  })
})
