import { describe, it, expect } from "vitest";
import { validateUrlSafety } from "./security";

describe("validateUrlSafety", () => {
  it("should allow valid public URLs", async () => {
    expect(await validateUrlSafety("https://google.com")).toBe(true);
    expect(await validateUrlSafety("http://example.com/api")).toBe(true);
    expect(await validateUrlSafety("https://8.8.8.8")).toBe(true); // Public IP
  });

  it("should block non-http protocols", async () => {
    expect(await validateUrlSafety("file:///etc/passwd")).toBe(false);
    expect(await validateUrlSafety("ftp://example.com")).toBe(false);
    expect(await validateUrlSafety("javascript:alert(1)")).toBe(false);
  });

  it("should block localhost and loopback", async () => {
    expect(await validateUrlSafety("http://localhost")).toBe(false);
    expect(await validateUrlSafety("http://localhost:3000")).toBe(false);
    expect(await validateUrlSafety("http://127.0.0.1")).toBe(false);
    expect(await validateUrlSafety("http://127.0.0.1:8080")).toBe(false);
    expect(await validateUrlSafety("http://[::1]")).toBe(false);
  });

  it("should block private IPv4 ranges", async () => {
    expect(await validateUrlSafety("http://10.0.0.1")).toBe(false);
    expect(await validateUrlSafety("http://192.168.1.1")).toBe(false);
    expect(await validateUrlSafety("http://169.254.169.254")).toBe(false);
    expect(await validateUrlSafety("http://172.16.0.1")).toBe(false);
    expect(await validateUrlSafety("http://172.31.255.255")).toBe(false);
  });

  it("should allow public IPs outside private ranges", async () => {
    expect(await validateUrlSafety("http://172.32.0.1")).toBe(true); // Outside 172.16-31 range
    expect(await validateUrlSafety("http://1.1.1.1")).toBe(true);
  });

  it("should block DNS names resolving to localhost/private IPs", async () => {
    expect(await validateUrlSafety("http://localtest.me")).toBe(false);
  });

  it("should handle invalid URLs gracefully", async () => {
    expect(await validateUrlSafety("not-a-url")).toBe(false);
    expect(await validateUrlSafety("")).toBe(false);
  });

  it("should block octal/hex IPs", async () => {
    expect(await validateUrlSafety("http://0177.0.0.1")).toBe(false);
    expect(await validateUrlSafety("http://0x7f.0.0.1")).toBe(false);
  });
});
