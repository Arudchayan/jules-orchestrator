import { describe, expect, it } from "vitest"

import { WEBHOOK_IDEMPOTENCY_MATRIX, idempotencyRuleFor } from "./webhook-idempotency"

describe("WEBHOOK_IDEMPOTENCY_MATRIX", () => {
  it("documents idempotency for every supported provider", () => {
    expect(WEBHOOK_IDEMPOTENCY_MATRIX.map((rule) => rule.provider).sort()).toEqual([
      "github",
      "linear",
      "slack",
    ])
    expect(idempotencyRuleFor("github")).toMatchObject({
      idHeader: "x-github-delivery",
      duplicateAction: "drop",
    })
  })
})
