import { describe, expect, it } from "vitest"

import {
  compareSessionsForTriage,
  getSessionFilterCounts,
  getSessionPresentation,
  matchesSessionFilter,
} from "./session-state"

describe("session-state presentation", () => {
  it("maps actionable states to human-facing buckets", () => {
    expect(getSessionPresentation("AWAITING_USER_FEEDBACK")).toMatchObject({
      filter: "needs_feedback",
      actionKind: "reply",
      actionLabel: "Reply to continue",
    })
    expect(getSessionPresentation("FAILED")).toMatchObject({
      filter: "failed",
      actionKind: "recover",
    })
    expect(getSessionPresentation("COMPLETED")).toMatchObject({
      filter: "completed",
      actionKind: "review",
    })
  })

  it("filters by workflow bucket instead of raw Jules state only", () => {
    expect(matchesSessionFilter({ state: "AWAITING_USER_FEEDBACK" }, "needs_feedback")).toBe(true)
    expect(matchesSessionFilter({ state: "AWAITING_PLAN_APPROVAL" }, "needs_feedback")).toBe(true)
    expect(matchesSessionFilter({ state: "IN_PROGRESS" }, "running")).toBe(true)
    expect(matchesSessionFilter({ state: "AWAITING_USER_FEEDBACK" }, "running")).toBe(false)
  })

  it("sorts sessions by triage priority before recency", () => {
    const sessions = [
      { state: "COMPLETED", createTime: "2026-06-17T10:00:00.000Z" },
      { state: "FAILED", createTime: "2026-06-15T10:00:00.000Z" },
      { state: "AWAITING_USER_FEEDBACK", createTime: "2026-06-14T10:00:00.000Z" },
      { state: "IN_PROGRESS", createTime: "2026-06-16T10:00:00.000Z" },
    ]

    sessions.sort(compareSessionsForTriage)

    expect(sessions.map((session) => session.state)).toEqual([
      "AWAITING_USER_FEEDBACK",
      "FAILED",
      "IN_PROGRESS",
      "COMPLETED",
    ])
  })

  it("sorts sessions with identical triage priority by createTime string descending (lexicographical string comparison)", () => {
    const sessions = [
      { state: "FAILED", createTime: "2026-06-15T09:00:00.000Z" }, // Older, same day
      { state: "FAILED", createTime: "2026-06-16T12:00:00.000Z" }, // Newest
      { state: "FAILED", createTime: "2026-06-15T10:00:00.000Z" }, // Newer on same day
      { state: "FAILED", createTime: "2026-06-10T10:00:00.000Z" }, // Oldest
    ]

    sessions.sort(compareSessionsForTriage)

    expect(sessions.map((session) => session.createTime)).toEqual([
      "2026-06-16T12:00:00.000Z", // Newest first
      "2026-06-15T10:00:00.000Z",
      "2026-06-15T09:00:00.000Z",
      "2026-06-10T10:00:00.000Z", // Oldest last
    ])
  })

  it("counts sessions by user-facing filter bucket", () => {
    expect(
      getSessionFilterCounts([
        { state: "AWAITING_USER_FEEDBACK" },
        { state: "AWAITING_PLAN_APPROVAL" },
        { state: "IN_PROGRESS" },
        { state: "FAILED" },
        { state: "COMPLETED" },
      ]),
    ).toEqual({
      all: 5,
      needs_feedback: 2,
      running: 1,
      failed: 1,
      completed: 1,
    })
  })
})
