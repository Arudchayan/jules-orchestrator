import { describe, expect, it } from "vitest"

import { computeRepoRiskScore } from "./repo-risk-score"

describe("computeRepoRiskScore", () => {
  it("weights failure, stale, and review pressure on a 0-100 scale", () => {
    expect(
      computeRepoRiskScore({
        totalSessions: 10,
        failedSessions: 2,
        staleSessions: 1,
        openPrs: 3,
      }),
    ).toBe(19)
  })
})
