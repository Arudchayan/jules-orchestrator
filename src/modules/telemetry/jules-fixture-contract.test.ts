import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { mergeSnapshot } from "./sync-sessions"
import { projectInboxCard } from "./project-inbox-card"
import type { JulesSessionSnapshotSource } from "./types"

type JulesSessionsListFixture = {
  sessions: JulesSessionSnapshotSource[]
  nextPageToken: string | null
}

const fixturePath = "fixtures/jules/sessions-list.sample.json"

describe("recorded Jules sessions fixture contract", () => {
  it("normalizes recorded list payloads into projected inbox cards", () => {
    const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as JulesSessionsListFixture
    const snapshots = fixture.sessions.map((session) =>
      mergeSnapshot(null, session, {
        now: new Date("2026-07-25T06:00:00.000Z"),
      }),
    )
    const cards = snapshots.map(projectInboxCard)

    expect(cards).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "sample-needs-reply",
          column: "needs_you",
          prompt: "Please update the CI dependency set and ask before changing lockfiles.",
          source: "github/acme/platform",
          repoLabel: "acme/platform",
          lastAgentQuestion: "Should I update the lockfile?",
          minutesWaiting: 60,
        }),
        expect.objectContaining({
          id: "sample-review",
          column: "review",
          hasPullRequest: true,
          repoLabel: "acme/platform",
        }),
      ]),
    )
  })
})
