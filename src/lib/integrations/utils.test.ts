import { describe, expect, it } from "vitest";

import { calculateBackoff } from "./utils";

describe("integration utils", () => {
  it("calculates deterministic backoff without jitter", () => {
    expect(calculateBackoff(1, 1000, 300000, false)).toBe(1000);
    expect(calculateBackoff(3, 1000, 300000, false)).toBe(4000);
    expect(calculateBackoff(20, 1000, 5000, false)).toBe(5000);
  });
});
