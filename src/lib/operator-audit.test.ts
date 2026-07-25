import { describe, expect, it } from "vitest"

import { buildOperatorAuditEvent } from "./operator-audit"

describe("buildOperatorAuditEvent", () => {
  it("builds a structured operator audit event payload", () => {
    const event = buildOperatorAuditEvent({
      userId: "user-1",
      action: "backup.export",
      entityType: "backup",
      entityId: "ops",
      metadata: { workflows: 2 },
    })

    expect(event).toMatchObject({
      type: "operator.audit",
      userId: "user-1",
      action: "backup.export",
    })
    expect(JSON.parse(event.payload)).toEqual({
      action: "backup.export",
      entityType: "backup",
      entityId: "ops",
      metadata: { workflows: 2 },
    })
  })
})
