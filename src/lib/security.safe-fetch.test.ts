import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventEmitter } from "events";

const lookupMock = vi.fn();
vi.mock("dns/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("dns/promises")>();
  return {
    ...actual,
    lookup: lookupMock,
    default: {
      ...actual.default,
      lookup: lookupMock,
    },
  };
});

const httpRequestMock = vi.fn();
const httpsRequestMock = vi.fn();

vi.mock("http", () => ({
  request: httpRequestMock,
  default: { request: httpRequestMock },
}));

vi.mock("https", () => ({
  request: httpsRequestMock,
  default: { request: httpsRequestMock },
}));

// Helper to mock request behavior
function mockRequest(responseBody: string = "{}", statusCode: number = 200) {
  const req = new EventEmitter() as any;
  req.end = vi.fn();
  req.write = vi.fn();

  const implementation = (options: any, callback: any) => {
    const res = new EventEmitter() as any;
    res.statusCode = statusCode;
    res.headers = { "content-type": "application/json" };

    // Execute callback with response
    callback(res);

    // Emit data and end
    res.emit("data", Buffer.from(responseBody));
    res.emit("end");

    return req;
  };

  return { req, implementation };
}

describe("safeFetch", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Default DNS mock
    lookupMock.mockImplementation(async (hostname: string) => {
      if (hostname === "google.com") return [{ address: "1.1.1.1", family: 4 }];
      if (hostname === "localtest.me") return [{ address: "127.0.0.1", family: 4 }];
      if (hostname === "private.internal") return [{ address: "192.168.1.1", family: 4 }];
      if (hostname === "example.com") return [{ address: "93.184.216.34", family: 4 }];
      throw new Error(`DNS lookup failed for ${hostname}`);
    });

    // Default Request mock
    const { implementation } = mockRequest();
    httpRequestMock.mockImplementation(implementation);
    httpsRequestMock.mockImplementation(implementation);
  });

  async function getSafeFetch() {
    const mod = await import("./security");
    return mod.safeFetch;
  }

  it("should fetch a valid public URL (HTTPS)", async () => {
    const safeFetch = await getSafeFetch();
    const { implementation } = mockRequest(JSON.stringify({ success: true }));
    httpsRequestMock.mockImplementation(implementation);

    const res = await safeFetch("https://google.com/api");
    const data = await res.json();

    expect(data).toEqual({ success: true });
    expect(httpsRequestMock).toHaveBeenCalledWith(
      expect.objectContaining({
        hostname: "1.1.1.1", // Connects to IP
        servername: "google.com", // SNI
        headers: expect.objectContaining({ Host: "google.com" }), // Host header
      }),
      expect.any(Function)
    );
  });

  it("should fetch a valid public URL (HTTP)", async () => {
    const safeFetch = await getSafeFetch();
    const { implementation } = mockRequest("ok");
    httpRequestMock.mockImplementation(implementation);

    const res = await safeFetch("http://example.com");
    const text = await res.text();

    expect(text).toBe("ok");
    expect(httpRequestMock).toHaveBeenCalledWith(
      expect.objectContaining({
        hostname: "93.184.216.34",
        headers: expect.objectContaining({ Host: "example.com" }),
      }),
      expect.any(Function)
    );
  });

  it("should throw for localhost", async () => {
    const safeFetch = await getSafeFetch();
    await expect(safeFetch("http://localhost")).rejects.toThrow(/Unsafe hostname/);
    await expect(safeFetch("http://127.0.0.1")).rejects.toThrow(/Unsafe hostname/);
    await expect(safeFetch("http://[::1]")).rejects.toThrow(/Unsafe hostname/);
  });

  it("should throw for private IP range", async () => {
    const safeFetch = await getSafeFetch();
    await expect(safeFetch("http://192.168.1.1")).rejects.toThrow(/Unsafe IP address/);
    await expect(safeFetch("http://10.0.0.1")).rejects.toThrow(/Unsafe IP address/);
  });

  it("should throw for DNS resolving to private IP (DNS Rebinding prevention)", async () => {
    const safeFetch = await getSafeFetch();
    await expect(safeFetch("http://localtest.me")).rejects.toThrow(/Unsafe hostname/);
    await expect(safeFetch("http://private.internal")).rejects.toThrow(/Unsafe hostname/);
  });

  it("should support request body and method", async () => {
    const safeFetch = await getSafeFetch();
    const { req, implementation } = mockRequest();
    httpsRequestMock.mockImplementation(implementation);

    await safeFetch("https://google.com", {
      method: "POST",
      body: JSON.stringify({ foo: "bar" }),
      headers: { "Content-Type": "application/json" },
    });

    expect(httpsRequestMock).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "Content-Type": "application/json" }),
      }),
      expect.any(Function)
    );
    expect(req.write).toHaveBeenCalledWith(JSON.stringify({ foo: "bar" }));
  });
});
