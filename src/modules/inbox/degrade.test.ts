import { describe, expect, it } from "vitest"

import { buildStaleBanner } from "./degrade"

describe("buildStaleBanner", () => {
  it("returns null when the last sync is still fresh", () => {
    expect(
      buildStaleBanner({
        lastSuccessAt: new Date("2026-07-25T06:00:00.000Z"),
        now: new Date("2026-07-25T06:05:00.000Z"),
        maxLagMs: 10 * 60 * 1000,
      }),
    ).toBeNull()
  })

  it("returns a stale banner when sync lag exceeds the configured maximum", () => {
    expect(
      buildStaleBanner({
        lastSuccessAt: new Date("2026-07-25T05:00:00.000Z"),
        now: new Date("2026-07-25T06:15:00.000Z"),
        maxLagMs: 30 * 60 * 1000,
      }),
    ).toEqual({
      stale: true,
      lagMs: 75 * 60 * 1000,
      message: "Jules data is stale; last successful sync was 75 minutes ago.",
    })
  })

  it("treats missing sync timestamps as stale", () => {
    expect(
      buildStaleBanner({
        lastSuccessAt: null,
        now: new Date("2026-07-25T06:15:00.000Z"),
        maxLagMs: 30 * 60 * 1000,
      }),
    ).toMatchObject({
      stale: true,
      lagMs: null,
    })
  })
})
