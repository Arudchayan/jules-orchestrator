import { describe, it, expect, vi, beforeEach } from "vitest";

const { lookupMock, httpRequestMock, httpsRequestMock } = vi.hoisted(() => ({
  lookupMock: vi.fn(),
  httpRequestMock: vi.fn(),
  httpsRequestMock: vi.fn(),
}));

vi.mock("dns/promises", () => ({
  lookup: lookupMock,
  default: {
    lookup: lookupMock,
  },
}));

vi.mock("http", () => ({
  default: {
    request: httpRequestMock,
    Agent: class Agent { constructor() {} }
  },
  request: httpRequestMock,
  Agent: class Agent { constructor() {} }
}));

vi.mock("https", () => ({
  default: {
    request: httpsRequestMock,
    Agent: class Agent { constructor() {} }
  },
  request: httpsRequestMock,
  Agent: class Agent { constructor() {} }
}));

async function getValidateUrlSafety() {
  const mod = await import("./security");
  return mod.validateUrlSafety;
}

async function getSafeFetch() {
  const mod = await import("./security");
  return mod.safeFetch;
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

describe("safeFetch", () => {
  beforeEach(() => {
    lookupMock.mockReset();
    httpRequestMock.mockReset();
    httpsRequestMock.mockReset();

    const reqMock = {
      on: vi.fn(),
      end: vi.fn(),
      write: vi.fn(),
      destroy: vi.fn(),
      setTimeout: vi.fn(),
    };
    httpRequestMock.mockReturnValue(reqMock);
    httpsRequestMock.mockReturnValue(reqMock);
  });

  it("should use https.request for https urls", async () => {
    const safeFetch = await getSafeFetch();
    safeFetch("https://example.com").catch(() => {});

    expect(httpsRequestMock).toHaveBeenCalled();
    expect(httpRequestMock).not.toHaveBeenCalled();
  });

  it("should use http.request for http urls", async () => {
    const safeFetch = await getSafeFetch();
    safeFetch("http://example.com").catch(() => {});

    expect(httpRequestMock).toHaveBeenCalled();
    expect(httpsRequestMock).not.toHaveBeenCalled();
  });

  it("should throw on invalid protocol", async () => {
    const safeFetch = await getSafeFetch();
    await expect(safeFetch("ftp://example.com")).rejects.toThrow("Invalid protocol");
  });

  it("should throw on localhost hostname before DNS resolution", async () => {
    const safeFetch = await getSafeFetch();
    await expect(safeFetch("http://localhost")).rejects.toThrow("Invalid or unsafe URL");
    await expect(safeFetch("http://127.0.0.1")).rejects.toThrow("Invalid or unsafe URL");
    expect(httpRequestMock).not.toHaveBeenCalled();
  });

  it("should throw on unsafe direct IP address", async () => {
    const safeFetch = await getSafeFetch();
    await expect(safeFetch("http://169.254.169.254")).rejects.toThrow("Invalid or unsafe URL");
    expect(httpRequestMock).not.toHaveBeenCalled();
  });

  it("should use custom lookup function that validates IP", async () => {
    const safeFetch = await getSafeFetch();
    safeFetch("https://example.com").catch(() => {});

    expect(httpsRequestMock).toHaveBeenCalled();
    const options = httpsRequestMock.mock.calls[0][1];
    expect(options.lookup).toBeDefined();

    const lookupFn = options.lookup;
    const cb = vi.fn();

    // Test unsafe IP
    lookupMock.mockResolvedValue([{ address: "127.0.0.1", family: 4 }]);
    await lookupFn("example.com", {}, cb);
    expect(cb).toHaveBeenCalledWith(expect.any(Error), "", 0);
    expect(cb.mock.calls[0][0].message).toContain("Unsafe IP");

    // Test safe IP
    cb.mockReset();
    lookupMock.mockResolvedValue([{ address: "1.1.1.1", family: 4 }]);
    await lookupFn("example.com", {}, cb);
    expect(cb).toHaveBeenCalledWith(null, "1.1.1.1", 4);
  });

  it("should handle DNS lookup failures", async () => {
    const safeFetch = await getSafeFetch();
    safeFetch("https://example.com").catch(() => {});

    const options = httpsRequestMock.mock.calls[0][1];
    const lookupFn = options.lookup;
    const cb = vi.fn();

    lookupMock.mockRejectedValue(new Error("DNS Error"));
    await lookupFn("example.com", {}, cb);
    expect(cb).toHaveBeenCalledWith(expect.any(Error), "", 0);
  });

  it("blocks bracketed IPv6, mapped IPv6, and trailing-dot localhost before request", async () => {
    const safeFetch = await getSafeFetch();

    for (const url of [
      "http://[::1]",
      "http://[fd00::1]",
      "http://[::ffff:127.0.0.1]",
      "http://localhost.",
    ]) {
      await expect(safeFetch(url)).rejects.toThrow("Invalid or unsafe URL");
    }
    expect(httpRequestMock).not.toHaveBeenCalled();
    expect(httpsRequestMock).not.toHaveBeenCalled();
  });

  it("rejects already-aborted signals before starting a request", async () => {
    const safeFetch = await getSafeFetch();
    const controller = new AbortController();
    controller.abort();

    await expect(safeFetch("https://example.com", { signal: controller.signal })).rejects.toThrow(
      "Request aborted",
    );
    expect(httpsRequestMock).not.toHaveBeenCalled();
  });

  it("rejects response stream errors instead of hanging", async () => {
    const { EventEmitter } = await import("node:events");
    const req = Object.assign(new EventEmitter(), {
      end: vi.fn(),
      write: vi.fn(),
      destroy: vi.fn(),
      setTimeout: vi.fn(),
    });
    httpsRequestMock.mockImplementation((_url: string, _opts: unknown, cb: (res: unknown) => void) => {
      const res = Object.assign(new EventEmitter(), {
        statusCode: 200,
        statusMessage: "OK",
        headers: {},
        complete: false,
        destroy: vi.fn(),
      });
      cb(res);
      queueMicrotask(() => res.emit("error", new Error("stream boom")));
      return req;
    });

    const safeFetch = await getSafeFetch();
    await expect(safeFetch("https://example.com")).rejects.toThrow("stream boom");
  });

  it("rejects oversized response bodies", async () => {
    const { EventEmitter } = await import("node:events");
    const req = Object.assign(new EventEmitter(), {
      end: vi.fn(),
      write: vi.fn(),
      destroy: vi.fn(),
      setTimeout: vi.fn(),
    });
    httpsRequestMock.mockImplementation((_url: string, _opts: unknown, cb: (res: unknown) => void) => {
      const res = Object.assign(new EventEmitter(), {
        statusCode: 200,
        statusMessage: "OK",
        headers: {},
        complete: false,
        destroy: vi.fn(),
      });
      cb(res);
      queueMicrotask(() => res.emit("data", Buffer.alloc(1024 * 1024 + 1)));
      return req;
    });

    const safeFetch = await getSafeFetch();
    await expect(safeFetch("https://example.com")).rejects.toThrow("Response too large");
  });
});
