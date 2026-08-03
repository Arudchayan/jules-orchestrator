import { describe, expect, it } from "vitest"

import { REDUCED_MOTION_AUDIT, reducedMotionAuditSummary } from "./reduced-motion-audit"

describe("reducedMotionAuditSummary", () => {
  it("counts audited surfaces and override follow-ups", () => {
    expect(reducedMotionAuditSummary(REDUCED_MOTION_AUDIT)).toEqual({
      checkedSurfaces: 3,
      requiresCssOverride: 0,
    })
  })
})
