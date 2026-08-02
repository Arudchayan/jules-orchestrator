import { describe, expect, it } from "vitest"

import {
  computeMttuMinutes,
  detectFailureSpike,
  failureMix,
  forecastQuotaBurn,
  promptFailureInsights,
  repoCohorts,
  unblockRate,
  webhookVolume,
  workflowHealth,
} from "./analytics"

const fixtures = [
  {
    julesSessionId: "a",
    state: "AWAITING_USER_FEEDBACK",
    observedAt: new Date("2026-07-24T10:00:00.000Z"),
  },
  {
    julesSessionId: "a",
    state: "IN_PROGRESS",
    observedAt: new Date("2026-07-24T10:30:00.000Z"),
  },
  {
    julesSessionId: "b",
    state: "AWAITING_PLAN_APPROVAL",
    observedAt: new Date("2026-07-24T11:00:00.000Z"),
  },
  {
    julesSessionId: "b",
    state: "COMPLETED",
    observedAt: new Date("2026-07-24T12:30:00.000Z"),
  },
  {
    julesSessionId: "c",
    state: "AWAITING_USER_FEEDBACK",
    observedAt: new Date("2026-07-24T13:00:00.000Z"),
  },
]

describe("computeMttuMinutes", () => {
  it("averages elapsed minutes from waiting states to the first unblocked observation", () => {
    expect(computeMttuMinutes(fixtures)).toBe(60)
  })

  it("returns zero when no sessions have been unblocked", () => {
    expect(computeMttuMinutes(fixtures.slice(-1))).toBe(0)
  })
})

describe("unblockRate", () => {
  it("returns the share of blocked sessions that later leave waiting states", () => {
    expect(unblockRate(fixtures)).toBeCloseTo(2 / 3)
  })
})

describe("failureMix", () => {
  it("classifies failed snapshot reasons into category counts", () => {
    expect(
      failureMix([
        { julesSessionId: "deps", state: "FAILED", failReasonRaw: "npm ERR module not found" },
        { julesSessionId: "tests", state: "FAILED", failReasonRaw: "vitest assertion failed" },
        { julesSessionId: "running", state: "IN_PROGRESS", failReasonRaw: "ignored" },
        { julesSessionId: "unknown", state: "FAILED", failReasonRaw: null },
      ]),
    ).toEqual({
      total: 3,
      categories: {
        deps: 1,
        tests: 1,
        unknown: 1,
      },
    })
  })
})

describe("detectFailureSpike", () => {
  it("detects when the latest failed count exceeds the baseline by the threshold", () => {
    expect(detectFailureSpike([2, 3, 2, 10], 2)).toEqual({
      isSpike: true,
      baseline: 7 / 3,
      latest: 10,
      threshold: 2,
    })
  })

  it("does not flag a spike without baseline data", () => {
    expect(detectFailureSpike([10], 2).isSpike).toBe(false)
  })
})

describe("forecastQuotaBurn", () => {
  it("projects remaining quota and daily budget for the rest of the window", () => {
    expect(forecastQuotaBurn({ used: 30, dailyLimit: 10, daysLeft: 5 })).toEqual({
      totalLimit: 50,
      remaining: 20,
      allowedPerDay: 4,
      percentUsed: 60,
      isOverLimit: false,
    })
  })

  it("clamps negative remaining quota and reports over-limit usage", () => {
    expect(forecastQuotaBurn({ used: 60, dailyLimit: 10, daysLeft: 5 })).toMatchObject({
      remaining: 0,
      isOverLimit: true,
    })
  })
})

describe("repoCohorts", () => {
  it("groups snapshots by repository and computes failure/PR rates", () => {
    expect(
      repoCohorts([
        {
          julesSessionId: "a",
          state: "FAILED",
          source: "github.com/acme/app",
          hasPr: false,
        },
        {
          julesSessionId: "b",
          state: "COMPLETED",
          source: "github.com/acme/app",
          hasPr: true,
        },
        {
          julesSessionId: "c",
          state: "COMPLETED",
          source: "github.com/acme/api",
          hasPr: true,
        },
      ]),
    ).toEqual([
      {
        repo: "acme/app",
        total: 2,
        failed: 1,
        completed: 1,
        withPr: 1,
        failureRate: 0.5,
      },
      {
        repo: "acme/api",
        total: 1,
        failed: 0,
        completed: 1,
        withPr: 1,
        failureRate: 0,
      },
    ])
  })
})

describe("workflowHealth", () => {
  it("computes durable workflow run health from statuses", () => {
    expect(
      workflowHealth([
        { status: "completed" },
        { status: "failed" },
        { status: "cancelled" },
        { status: "running" },
        { status: "pending" },
      ]),
    ).toEqual({
      totalRuns: 5,
      running: 2,
      completed: 1,
      failed: 1,
      cancelled: 1,
      successRate: 0.2,
    })
  })
})

describe("webhookVolume", () => {
  it("combines integration events and webhook invocations into volume counts", () => {
    expect(
      webhookVolume(
        [{ status: "received" }, { status: "failed" }],
        [{ status: "success" }, { status: "ignored" }],
      ),
    ).toEqual({
      totalEvents: 2,
      totalInvocations: 2,
      received: 3,
      failed: 1,
    })
  })
})

describe("promptFailureInsights", () => {
  it("buckets prompt length and computes failure rates", () => {
    const longPrompt = "x".repeat(1200)

    expect(
      promptFailureInsights([
        { julesSessionId: "short-fail", state: "FAILED", prompt: "fix tests" },
        { julesSessionId: "short-ok", state: "COMPLETED", prompt: "ship docs" },
        { julesSessionId: "long-fail", state: "FAILED", prompt: longPrompt },
      ]),
    ).toEqual([
      { bucket: "short", total: 2, failed: 1, failureRate: 0.5 },
      { bucket: "medium", total: 0, failed: 0, failureRate: 0 },
      { bucket: "long", total: 1, failed: 1, failureRate: 1 },
    ])
  })
})

describe("groupedBySession string comparison sorting", () => {
  it("sorts correctly even with mixed or invalid formats by defaulting to timestamp parse", () => {
    // Unblock rate uses groupedBySession internally
    const mixedFixtures = [
      {
        julesSessionId: "mix",
        state: "IN_PROGRESS",
        observedAt: "invalid-date",
      },
      {
        julesSessionId: "mix",
        state: "AWAITING_USER_FEEDBACK",
        observedAt: new Date("2026-07-24T10:00:00.000Z"),
      },
      {
        julesSessionId: "mix",
        state: "COMPLETED",
        observedAt: "2026-07-24T12:00:00Z",
      },
      {
        julesSessionId: "mix",
        state: "AWAITING_USER_FEEDBACK",
        observedAt: "2026-07-24T10:30:00.000Z",
      }
    ]

    expect(unblockRate(mixedFixtures)).toBe(1)
  })
})
