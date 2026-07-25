import { describe, expect, it } from "vitest"

import { buildSlackOutboxMessage } from "./slack-outbox"

describe("buildSlackOutboxMessage", () => {
  it("builds a deduplicated Slack outbox message", () => {
    expect(
      buildSlackOutboxMessage({
        channel: "#ops",
        text: "Failure spike detected",
        dedupeParts: ["analytics", "failure_spike", "2026-07-25"],
      }),
    ).toEqual({
      channel: "#ops",
      text: "Failure spike detected",
      dedupeKey: "analytics:failure_spike:2026-07-25",
      blocks: undefined,
    })
  })
})
