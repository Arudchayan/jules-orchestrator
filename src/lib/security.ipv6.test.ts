import { describe, it, expect, vi } from "vitest";
import { isIpSafe } from "./security";

// Mock dns lookup to avoid external dependencies and side effects
vi.mock("dns/promises", () => ({
  lookup: async () => [], // No DNS resolution needed for IP tests
  default: {
    lookup: async () => [],
  },
}));

describe("isIpSafe - IPv6 Normalization Bypass", () => {
  it("should block expanded IPv6 loopback", () => {
    // 0:0:0:0:0:0:0:1 is the expanded form of ::1
    // The current implementation checks only strict equality against "::1"
    expect(isIpSafe("0:0:0:0:0:0:0:1")).toBe(false);
  });

  it("should block fully expanded IPv6 loopback", () => {
    expect(isIpSafe("0000:0000:0000:0000:0000:0000:0000:0001")).toBe(false);
  });

  it("should block IPv4-compatible IPv6 loopback (hex)", () => {
    // ::127.0.0.1 -> ::7f00:1 (normalized hex)
    // The current implementation doesn't handle this format
    expect(isIpSafe("::7f00:1")).toBe(false);
  });

  it("should block IPv6 unspecified", () => {
      // :: is unspecified
      // 0:0:0:0:0:0:0:0 is expanded unspecified
      expect(isIpSafe("0:0:0:0:0:0:0:0")).toBe(false);
  });

  it("should allow public IPv6", () => {
      // 2001:db8::1 is documentation prefix but generally routable if not reserved
      // Let's use Google DNS: 2001:4860:4860::8888
      expect(isIpSafe("2001:4860:4860::8888")).toBe(true);
  });

  it("should block IPv4-mapped IPv6 loopback (hex)", () => {
      // ::ffff:127.0.0.1 -> ::ffff:7f00:1
      expect(isIpSafe("::ffff:7f00:1")).toBe(false);
  });

  it("should block the full IPv6 link-local, site-local, and multicast ranges", () => {
      expect(isIpSafe("fe80::1")).toBe(false);
      expect(isIpSafe("fe90::1")).toBe(false);
      expect(isIpSafe("fea0::1")).toBe(false);
      expect(isIpSafe("febf::1")).toBe(false);
      expect(isIpSafe("fec0::1")).toBe(false);
      expect(isIpSafe("ff02::1")).toBe(false);
  });
});
