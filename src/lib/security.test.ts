import { describe, it, expect } from "vitest";
import { isSafeUrl } from "./security";

describe("isSafeUrl", () => {
  it("should allow valid public URLs", () => {
    expect(isSafeUrl("https://google.com")).toBe(true);
    expect(isSafeUrl("http://example.com/api")).toBe(true);
    expect(isSafeUrl("https://8.8.8.8")).toBe(true); // Public IP
  });

  it("should block non-http protocols", () => {
    expect(isSafeUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeUrl("ftp://example.com")).toBe(false);
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
  });

  it("should block localhost and loopback", () => {
    expect(isSafeUrl("http://localhost")).toBe(false);
    expect(isSafeUrl("http://localhost:3000")).toBe(false);
    expect(isSafeUrl("http://127.0.0.1")).toBe(false);
    expect(isSafeUrl("http://127.0.0.1:8080")).toBe(false);
    expect(isSafeUrl("http://[::1]")).toBe(false);
  });

  it("should block private IPv4 ranges", () => {
    expect(isSafeUrl("http://10.0.0.1")).toBe(false);
    expect(isSafeUrl("http://192.168.1.1")).toBe(false);
    expect(isSafeUrl("http://169.254.169.254")).toBe(false);
    expect(isSafeUrl("http://172.16.0.1")).toBe(false);
    expect(isSafeUrl("http://172.31.255.255")).toBe(false);
  });

  it("should allow public IPs outside private ranges", () => {
    expect(isSafeUrl("http://172.32.0.1")).toBe(true); // Outside 172.16-31 range
    expect(isSafeUrl("http://1.1.1.1")).toBe(true);
  });

  it("should handle invalid URLs gracefully", () => {
    expect(isSafeUrl("not-a-url")).toBe(false);
    expect(isSafeUrl("")).toBe(false);
  });
});
