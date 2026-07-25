import { describe, expect, it } from "vitest"

import { isStuck } from "./stuck"

describe("isStuck", () => {
  it("marks active sessions stale after the default threshold", () => {
    expect(
      isStuck({
        state: "IN_PROGRESS",
        minutesSinceActivity: 241,
      }),
    ).toBe(true)
  })

  it("does not mark active sessions stale before the threshold", () => {
    expect(
      isStuck({
        state: "PLANNING",
        minutesSinceActivity: 239,
      }),
    ).toBe(false)
  })

  it("uses a custom threshold in hours", () => {
    expect(
      isStuck({
        state: "QUEUED",
        minutesSinceActivity: 61,
        thresholdHours: 1,
      }),
    ).toBe(true)
  })

  it("does not mark terminal or operator-waiting states as stuck", () => {
    expect(isStuck({ state: "COMPLETED", minutesSinceActivity: 1_000 })).toBe(false)
    expect(isStuck({ state: "FAILED", minutesSinceActivity: 1_000 })).toBe(false)
    expect(isStuck({ state: "AWAITING_USER_FEEDBACK", minutesSinceActivity: 1_000 })).toBe(false)
  })
})
