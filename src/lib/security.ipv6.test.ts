
import { describe, it, expect } from "vitest";
import { isIpSafe } from "./security";

describe("isIpSafe IPv6 Normalization", () => {
  it("should block standard loopback", () => {
    expect(isIpSafe("::1")).toBe(false);
  });

  it("should block expanded loopback", () => {
    expect(isIpSafe("0:0:0:0:0:0:0:1")).toBe(false);
    expect(isIpSafe("0000:0000:0000:0000:0000:0000:0000:0001")).toBe(false);
  });

  it("should block unspecified address", () => {
    expect(isIpSafe("::")).toBe(false);
    expect(isIpSafe("0:0:0:0:0:0:0:0")).toBe(false);
  });

  it("should allow safe global unicast addresses", () => {
    // 2001:db8::1 (Documentation) - Global Unicast 2000::/3 should be safe.
    expect(isIpSafe("2001:db8::1")).toBe(true);
  });

  it("should still block mapped loopback", () => {
    expect(isIpSafe("::ffff:127.0.0.1")).toBe(false);
    expect(isIpSafe("::ffff:7f00:1")).toBe(false); // 127.0.0.1 in hex
  });

  it("should handle mixed case", () => {
    expect(isIpSafe("0000:0000:0000:0000:0000:0000:0000:0001".toUpperCase())).toBe(false);
  });
});
