import { describe, expect, it } from "vitest"

import { deterministicSample } from "./sampling"

describe("deterministicSample", () => {
  it("keeps every nth item with an optional offset", () => {
    expect(deterministicSample(["a", "b", "c", "d", "e"], 2)).toEqual(["a", "c", "e"])
    expect(deterministicSample(["a", "b", "c", "d", "e"], 2, 1)).toEqual(["b", "d"])
  })
})
