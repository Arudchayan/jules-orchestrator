import { describe, expect, it } from "vitest"

import { computeNextCursor, filterSessionsUpdatedAfter } from "./delta-sync"

type DeltaSession = {
  id: string
  updateTime?: string | null
}

describe("filterSessionsUpdatedAfter", () => {
  it("keeps sessions updated strictly after the cursor", () => {
    const sessions: DeltaSession[] = [
      { id: "same", updateTime: "2026-07-25T05:00:00.000Z" },
      { id: "new", updateTime: "2026-07-25T05:01:00.000Z" },
      { id: "old", updateTime: "2026-07-25T04:59:59.999Z" },
      { id: "missing" },
      { id: "bad", updateTime: "not-a-date" },
    ]

    expect(filterSessionsUpdatedAfter(sessions, "2026-07-25T05:00:00.000Z")).toEqual([
      { id: "new", updateTime: "2026-07-25T05:01:00.000Z" },
    ])
  })

  it("returns valid dated sessions when no cursor is available", () => {
    const sessions: DeltaSession[] = [
      { id: "valid", updateTime: "2026-07-25T05:00:00.000Z" },
      { id: "missing" },
      { id: "bad", updateTime: "not-a-date" },
    ]

    expect(filterSessionsUpdatedAfter(sessions, null)).toEqual([
      { id: "valid", updateTime: "2026-07-25T05:00:00.000Z" },
    ])
  })

  it("treats an invalid cursor as no cursor", () => {
    const sessions: DeltaSession[] = [
      { id: "valid", updateTime: "2026-07-25T05:00:00.000Z" },
    ]

    expect(filterSessionsUpdatedAfter(sessions, "not-a-date")).toEqual(sessions)
  })
})

describe("computeNextCursor", () => {
  it("returns the newest valid updateTime as an ISO string", () => {
    expect(
      computeNextCursor([
        { id: "a", updateTime: "2026-07-25T05:00:00.000Z" },
        { id: "b", updateTime: "2026-07-25T05:15:00.000Z" },
        { id: "c", updateTime: "not-a-date" },
      ]),
    ).toBe("2026-07-25T05:15:00.000Z")
  })

  it("falls back to the previous cursor when no valid updateTime exists", () => {
    expect(
      computeNextCursor(
        [
          { id: "missing" },
          { id: "bad", updateTime: "not-a-date" },
        ],
        "2026-07-25T05:00:00.000Z",
      ),
    ).toBe("2026-07-25T05:00:00.000Z")
  })

  it("returns null when neither sessions nor previous cursor provide a valid date", () => {
    expect(computeNextCursor([{ id: "bad", updateTime: "not-a-date" }], "not-a-date")).toBeNull()
  })
})
