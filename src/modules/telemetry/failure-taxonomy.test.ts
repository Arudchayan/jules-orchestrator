import { describe, expect, it } from "vitest"

import { classifyFailure } from "./failure-taxonomy"

describe("classifyFailure", () => {
  it.each([
    ["npm ERR! peer dep conflict while installing", "deps"],
    ["pytest failed: expected 200 received 500", "tests"],
    ["403 permission denied writing to repo", "permissions"],
    ["operation timed out after 300s", "timeout"],
    ["ambiguous instructions; cannot determine target branch", "ambiguous"],
  ] as const)("classifies %s as %s", (reason, expected) => {
    expect(classifyFailure(reason)).toBe(expected)
  })

  it("returns unknown for empty or unrecognized reasons", () => {
    expect(classifyFailure("")).toBe("unknown")
    expect(classifyFailure("The agent stopped unexpectedly")).toBe("unknown")
  })
})
