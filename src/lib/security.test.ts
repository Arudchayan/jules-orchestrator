import { describe, it, expect, vi, beforeEach } from "vitest";

const lookupMock = vi.fn();

vi.mock("dns/promises", () => ({
  lookup: lookupMock,
  default: {
    lookup: lookupMock,
  },
}));

async function getValidateUrlSafety() {
  const mod = await import("./security");
  return mod.validateUrlSafety;
}

describe("validateUrlSafety", () => {
  beforeEach(() => {
    lookupMock.mockReset();
    lookupMock.mockImplementation(async (hostname: string) => {
      switch (hostname) {
        case "google.com":
          return [{ address: "142.250.72.14", family: 4 }];
        case "example.com":
          return [{ address: "93.184.216.34", family: 4 }];
        case "localtest.me":
          return [{ address: "127.0.0.1", family: 4 }];
        default:
          throw new Error(`DNS lookup failed for ${hostname}`);
      }
    });
  });

  it("should allow valid public URLs", async () => {
    const validateUrlSafety = await getValidateUrlSafety();

    expect(await validateUrlSafety("https://google.com")).toBe(true);
    expect(await validateUrlSafety("http://example.com/api")).toBe(true);
    expect(await validateUrlSafety("https://8.8.8.8")).toBe(true); // Public IP
  });

  it("should block non-http protocols", async () => {
    const validateUrlSafety = await getValidateUrlSafety();

    expect(await validateUrlSafety("file:///etc/passwd")).toBe(false);
    expect(await validateUrlSafety("ftp://example.com")).toBe(false);
    expect(await validateUrlSafety("javascript:alert(1)")).toBe(false);
  });

  it("should block localhost and loopback", async () => {
    const validateUrlSafety = await getValidateUrlSafety();

    expect(await validateUrlSafety("http://localhost")).toBe(false);
    expect(await validateUrlSafety("http://localhost:3000")).toBe(false);
    expect(await validateUrlSafety("http://127.0.0.1")).toBe(false);
    expect(await validateUrlSafety("http://127.0.0.1:8080")).toBe(false);
    expect(await validateUrlSafety("http://[::1]")).toBe(false);
  });

  it("should block private IPv4 ranges", async () => {
    const validateUrlSafety = await getValidateUrlSafety();

    expect(await validateUrlSafety("http://10.0.0.1")).toBe(false);
    expect(await validateUrlSafety("http://192.168.1.1")).toBe(false);
    expect(await validateUrlSafety("http://169.254.169.254")).toBe(false);
    expect(await validateUrlSafety("http://172.16.0.1")).toBe(false);
    expect(await validateUrlSafety("http://172.31.255.255")).toBe(false);
  });

  it("should allow public IPs outside private ranges", async () => {
    const validateUrlSafety = await getValidateUrlSafety();

    expect(await validateUrlSafety("http://172.32.0.1")).toBe(true); // Outside 172.16-31 range
    expect(await validateUrlSafety("http://1.1.1.1")).toBe(true);
  });

  it("should block DNS names resolving to localhost/private IPs", async () => {
    const validateUrlSafety = await getValidateUrlSafety();

    expect(await validateUrlSafety("http://localtest.me")).toBe(false);
  });

  it("should handle invalid URLs gracefully", async () => {
    const validateUrlSafety = await getValidateUrlSafety();

    expect(await validateUrlSafety("not-a-url")).toBe(false);
    expect(await validateUrlSafety("")).toBe(false);
  });

  it("should block octal/hex IPs", async () => {
    const validateUrlSafety = await getValidateUrlSafety();

    expect(await validateUrlSafety("http://0177.0.0.1")).toBe(false);
    expect(await validateUrlSafety("http://0x7f.0.0.1")).toBe(false);
  });
});
