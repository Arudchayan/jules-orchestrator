import { describe, expect, it } from "vitest"

import { summarizeSnapshotDq } from "./snapshot-dq"

describe("summarizeSnapshotDq", () => {
  it("counts missing required snapshot fields", () => {
    expect(
      summarizeSnapshotDq([
        { julesSessionId: "a", state: "COMPLETED", updateTime: new Date() },
        { julesSessionId: null, state: null, updateTime: null },
      ]),
    ).toEqual({
      checked: 2,
      missingId: 1,
      missingState: 1,
      missingUpdateTime: 1,
    })
  })
})
