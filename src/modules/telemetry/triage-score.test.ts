import { describe, expect, it } from "vitest"

import { computeTriageScore } from "./triage-score"

describe("computeTriageScore", () => {
  it("prioritizes sessions awaiting operator action", () => {
    expect(
      computeTriageScore({
        state: "AWAITING_USER_FEEDBACK",
        minutesWaiting: 30,
        hasPr: false,
      }),
    ).toBeGreaterThan(
      computeTriageScore({
        state: "IN_PROGRESS",
        minutesWaiting: 30,
        hasPr: false,
      }),
    )
  })

  it("keeps failed sessions high priority", () => {
    expect(
      computeTriageScore({
        state: "FAILED",
        minutesWaiting: 0,
        hasPr: false,
      }),
    ).toBeGreaterThanOrEqual(80)
  })

  it("elevates stale running sessions after two hours", () => {
    expect(
      computeTriageScore({
        state: "IN_PROGRESS",
        minutesWaiting: 121,
        hasPr: false,
      }),
    ).toBeGreaterThan(
      computeTriageScore({
        state: "IN_PROGRESS",
        minutesWaiting: 120,
        hasPr: false,
      }),
    )
  })

  it("keeps completed sessions low while giving PRs a modest bump", () => {
    const completed = computeTriageScore({
      state: "COMPLETED",
      minutesWaiting: 500,
      hasPr: false,
    })
    const completedWithPr = computeTriageScore({
      state: "COMPLETED",
      minutesWaiting: 500,
      hasPr: true,
    })

    expect(completed).toBeLessThan(30)
    expect(completedWithPr).toBeGreaterThan(completed)
    expect(completedWithPr).toBeLessThan(40)
  })

  it("adds repo priority without exceeding the score bounds", () => {
    expect(
      computeTriageScore({
        state: "AWAITING_PLAN_APPROVAL",
        minutesWaiting: 1_000,
        hasPr: true,
        repoPriority: 100,
      }),
    ).toBe(100)
  })
})
