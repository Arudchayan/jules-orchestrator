import { describe, expect, it } from "vitest"

import { computeMinutesWaiting, detectTransition, extractFailReason, mergeSnapshot } from "./sync-sessions"
import { projectInboxCard } from "./project-inbox-card"
import type { JulesSessionSnapshotRecord, JulesSessionSnapshotSource } from "./types"

function snapshot(
  overrides: Partial<JulesSessionSnapshotRecord> = {},
): JulesSessionSnapshotRecord {
  return {
    julesSessionId: "session-1",
    title: "Fix flaky test",
    state: "IN_PROGRESS",
    prompt: "Please fix the flaky test",
    source: "github/acme/app",
    url: "https://jules.google.com/session/session-1",
    hasPr: false,
    failReasonRaw: null,
    lastAgentQuestion: null,
    minutesWaiting: null,
    createTime: new Date("2026-07-25T05:00:00.000Z"),
    updateTime: new Date("2026-07-25T05:10:00.000Z"),
    rawJson: "{}",
    syncedAt: new Date("2026-07-25T05:15:00.000Z"),
    userId: "user-1",
    ...overrides,
  }
}

describe("mergeSnapshot", () => {
  it("normalizes a Jules session into a snapshot record", () => {
    const merged = mergeSnapshot(
      null,
      {
        name: "users/me/sessions/session-1",
        prompt: "Please fix the flaky test",
        title: "Fix flaky test",
        state: "COMPLETED",
        url: "https://jules.google.com/session/session-1",
        createTime: "2026-07-25T05:00:00.000Z",
        updateTime: "2026-07-25T05:45:00.000Z",
        sourceContext: { source: "github/acme/app" },
        outputs: [
          {
            pullRequest: {
              url: "https://github.com/acme/app/pull/12",
              title: "Fix flaky test",
              description: "Ready for review",
            },
          },
        ],
      },
      {
        now: new Date("2026-07-25T06:00:00.000Z"),
        userId: "user-1",
      },
    )

    expect(merged).toMatchObject({
      julesSessionId: "session-1",
      state: "COMPLETED",
      title: "Fix flaky test",
      source: "github/acme/app",
      hasPr: true,
      userId: "user-1",
      minutesWaiting: null,
    })
    expect(merged.createTime?.toISOString()).toBe("2026-07-25T05:00:00.000Z")
    expect(merged.updateTime?.toISOString()).toBe("2026-07-25T05:45:00.000Z")
    expect(merged.syncedAt.toISOString()).toBe("2026-07-25T06:00:00.000Z")
    expect(JSON.parse(merged.rawJson ?? "{}")).toMatchObject({
      state: "COMPLETED",
    })
  })

  it("preserves previous nullable fields when the incoming session omits them", () => {
    const merged = mergeSnapshot(
      snapshot({
        title: "Existing title",
        prompt: "Existing prompt",
        source: "github/acme/existing",
        url: "https://jules.google.com/session/existing",
      }),
      {
        name: "sessions/session-1",
        state: "IN_PROGRESS",
        createTime: "",
        updateTime: "",
      },
      { now: new Date("2026-07-25T06:00:00.000Z") },
    )

    expect(merged).toMatchObject({
      title: "Existing title",
      prompt: "Existing prompt",
      source: "github/acme/existing",
      url: "https://jules.google.com/session/existing",
    })
  })

  it("defaults blank state to STATE_UNSPECIFIED and preserves existing ownership", () => {
    const merged = mergeSnapshot(
      snapshot({ userId: "owner-1" }),
      {
        name: "sessions/session-1",
        state: "  ",
        createTime: "2026-07-25T05:00:00.000Z",
        updateTime: "2026-07-25T05:30:00.000Z",
      },
      { now: new Date("2026-07-25T06:00:00.000Z") },
    )

    expect(merged.state).toBe("STATE_UNSPECIFIED")
    expect(merged.userId).toBe("owner-1")
    expect(merged.minutesWaiting).toBeNull()
  })

  it("keeps previous rawJson when the incoming session cannot be serialized", () => {
    const circular: Record<string, unknown> = {
      name: "sessions/session-1",
      state: "IN_PROGRESS",
    }
    circular.self = circular

    const merged = mergeSnapshot(
      snapshot({ rawJson: "{\"old\":1}" }),
      circular as unknown as JulesSessionSnapshotSource,
      { now: new Date("2026-07-25T06:00:00.000Z") },
    )

    expect(merged.rawJson).toBe("{\"old\":1}")
  })
})

describe("detectTransition", () => {
  it("returns null when there is no previous snapshot", () => {
    expect(detectTransition(null, snapshot())).toBeNull()
  })

  it("returns null when the state did not change", () => {
    expect(
      detectTransition(snapshot({ state: "IN_PROGRESS" }), snapshot({ state: "IN_PROGRESS" })),
    ).toBeNull()
  })

  it("returns a transition when a previous state changes", () => {
    expect(
      detectTransition(
        snapshot({ state: "IN_PROGRESS" }),
        snapshot({ state: "AWAITING_USER_FEEDBACK" }),
        new Date("2026-07-25T06:00:00.000Z"),
      ),
    ).toEqual({
      julesSessionId: "session-1",
      fromState: "IN_PROGRESS",
      toState: "AWAITING_USER_FEEDBACK",
      observedAt: new Date("2026-07-25T06:00:00.000Z"),
    })
  })
})

describe("extractFailReason", () => {
  it("extracts failure reasons from known Jules failure shapes", () => {
    expect(extractFailReason({ sessionFailed: { reason: "Tests failed" } })).toBe(
      "Tests failed",
    )
    expect(extractFailReason({ error: { message: "Build failed" } })).toBe(
      "Build failed",
    )
    expect(extractFailReason({ failReasonRaw: "Timed out" })).toBe("Timed out")
  })

  it("returns null when no failure reason exists", () => {
    expect(extractFailReason({ state: "COMPLETED" })).toBeNull()
  })
})

describe("computeMinutesWaiting", () => {
  it("floors elapsed minutes for states that need operator action", () => {
    expect(
      computeMinutesWaiting(
        snapshot({
          state: "AWAITING_PLAN_APPROVAL",
          updateTime: new Date("2026-07-25T05:00:30.000Z"),
        }),
        new Date("2026-07-25T05:45:29.000Z"),
      ),
    ).toBe(44)
  })

  it("returns null for non-waiting states or missing timestamps", () => {
    expect(computeMinutesWaiting(snapshot({ state: "IN_PROGRESS" }))).toBeNull()
    expect(
      computeMinutesWaiting(
        snapshot({
          state: "AWAITING_USER_FEEDBACK",
          createTime: null,
          updateTime: null,
        }),
      ),
    ).toBeNull()
  })

  it("falls back to createTime and clamps future timestamps to zero", () => {
    expect(
      computeMinutesWaiting(
        snapshot({
          state: "AWAITING_USER_FEEDBACK",
          createTime: new Date("2026-07-25T05:00:00.000Z"),
          updateTime: null,
        }),
        new Date("2026-07-25T05:10:00.000Z"),
      ),
    ).toBe(10)
    expect(
      computeMinutesWaiting(
        snapshot({
          state: "AWAITING_USER_FEEDBACK",
          updateTime: new Date("2026-07-25T07:00:00.000Z"),
        }),
        new Date("2026-07-25T06:00:00.000Z"),
      ),
    ).toBe(0)
  })
})

describe("projectInboxCard", () => {
  it("projects telemetry snapshots into inbox cards", () => {
    expect(
      projectInboxCard(
        snapshot({
          state: "COMPLETED",
          hasPr: true,
          updateTime: new Date("2026-07-25T05:45:00.000Z"),
        }),
      ),
    ).toMatchObject({
      id: "session-1",
      column: "review",
      hasPullRequest: true,
      isFailed: false,
      updatedAtMs: Date.parse("2026-07-25T05:45:00.000Z"),
    })
  })
})
