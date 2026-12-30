import { readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"

import { describe, expect, it } from "vitest"

import { mergeSnapshot } from "./sync-sessions"
import { projectInboxCard } from "./project-inbox-card"
import type { JulesSessionSnapshotSource } from "./types"

type JulesSessionsListFixture = {
  sessions: JulesSessionSnapshotSource[]
  nextPageToken: string | null
}

type SessionListContract = {
  requiredFields: string[]
  optionalFields: string[]
  fixture: string
}

const contractPath = "fixtures/jules/contracts/session-list.contract.json"
const contract = JSON.parse(readFileSync(contractPath, "utf8")) as SessionListContract
const fixturePath = resolve(dirname(contractPath), contract.fixture)

describe("recorded Jules sessions fixture contract", () => {
  it("normalizes recorded list payloads into projected inbox cards", () => {
    const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as JulesSessionsListFixture
    const allowedFields = new Set([...contract.requiredFields, ...contract.optionalFields])
    for (const session of fixture.sessions) {
      for (const field of contract.requiredFields) {
        expect(session).toHaveProperty(field)
      }
      for (const key of Object.keys(session)) {
        expect(allowedFields.has(key)).toBe(true)
      }
    }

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
          state: "AWAITING_USER_FEEDBACK",
          column: "needs_you",
          prompt: "Please update the CI dependency set and ask before changing lockfiles.",
          source: "github/acme/platform",
          repoLabel: "acme/platform",
          lastAgentQuestion: "Should I update the lockfile?",
          minutesWaiting: 60,
        }),
        expect.objectContaining({
          id: "sample-review",
          state: "COMPLETED",
          column: "review",
          hasPullRequest: true,
          repoLabel: "acme/platform",
        }),
      ]),
    )
  })
})
