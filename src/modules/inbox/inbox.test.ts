import { afterEach, describe, expect, it, vi } from "vitest"

import type { Session } from "@/modules/jules-bridge"

import { mapSessionToColumn, sortInboxCards } from "./index"

afterEach(() => {
  vi.useRealTimers()
})

function session(overrides: Partial<Session> & Pick<Session, "state">): Session {
  const id = overrides.id ?? overrides.state.toLowerCase()
  return {
    name: `sessions/${id}`,
    id,
    prompt: `Prompt for ${id}`,
    state: overrides.state,
    url: `https://jules.google.com/session/${id}`,
    createTime: "2024-01-01T00:00:00.000Z",
    updateTime: "2024-01-01T00:00:00.000Z",
    ...overrides,
  }
}

describe("mapSessionToColumn", () => {
  it.each([
    ["AWAITING_USER_FEEDBACK", "needs_you"],
    ["AWAITING_PLAN_APPROVAL", "needs_you"],
    ["FAILED", "needs_you"],
    ["QUEUED", "running"],
    ["PLANNING", "running"],
    ["IN_PROGRESS", "running"],
    ["PAUSED", "running"],
    ["COMPLETED", "done"],
  ] as const)("maps %s to %s", (state, column) => {
    expect(mapSessionToColumn(session({ state }))).toBe(column)
  })

  it("maps completed sessions with pull requests to review", () => {
    expect(
      mapSessionToColumn(
        session({
          state: "COMPLETED",
          outputs: [
            {
              pullRequest: {
                url: "https://github.com/acme/repo/pull/1",
                title: "Ship it",
                description: "Ready for review",
              },
            },
          ],
        }),
      ),
    ).toBe("review")
  })
})

describe("sortInboxCards", () => {
  it("orders cards by NeedsYou aging, failed, stale running, review, and done", () => {
    const cards = [
      session({ id: "done", state: "COMPLETED", updateTime: "2024-01-10T00:00:00.000Z" }),
      session({ id: "running-old", state: "QUEUED", updateTime: "2024-01-03T00:00:00.000Z" }),
      session({ id: "failed", state: "FAILED", updateTime: "2024-01-02T00:00:00.000Z" }),
      session({
        id: "review",
        state: "COMPLETED",
        updateTime: "2024-01-08T00:00:00.000Z",
        outputs: [
          {
            pullRequest: {
              url: "https://github.com/acme/repo/pull/2",
              title: "Review me",
              description: "PR opened",
            },
          },
        ],
      }),
      session({
        id: "needs-new",
        state: "AWAITING_USER_FEEDBACK",
        updateTime: "2024-01-05T00:00:00.000Z",
      }),
      session({
        id: "needs-old",
        state: "AWAITING_PLAN_APPROVAL",
        updateTime: "2024-01-01T00:00:00.000Z",
      }),
      session({
        id: "running-new",
        state: "IN_PROGRESS",
        updateTime: "2024-01-04T00:00:00.000Z",
      }),
    ]

    expect(sortInboxCards(cards).map((item) => item.id)).toEqual([
      "needs-old",
      "needs-new",
      "failed",
      "running-old",
      "running-new",
      "review",
      "done",
    ])
  })

  it("uses createTime when updateTime is missing", () => {
    const cards = [
      session({ id: "old", state: "IN_PROGRESS", createTime: "2024-01-01T00:00:00.000Z", updateTime: "" }),
      session({ id: "new", state: "IN_PROGRESS", createTime: "2024-01-02T00:00:00.000Z", updateTime: "" }),
    ]

    expect(sortInboxCards(cards).map((item) => item.id)).toEqual(["old", "new"])
  })

  it("orders same-column cards by triage score before recency", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-07-25T06:00:00.000Z"))

    const cards = sortInboxCards([
      session({
        id: "fresh-running",
        state: "IN_PROGRESS",
        updateTime: "2026-07-25T05:55:00.000Z",
      }),
      session({
        id: "stale-running",
        state: "IN_PROGRESS",
        updateTime: "2026-07-25T03:59:00.000Z",
      }),
    ])

    expect(cards.map((item) => item.id)).toEqual(["stale-running", "fresh-running"])
    expect(cards[0].triageScore).toBeGreaterThan(cards[1].triageScore)
  })
})
