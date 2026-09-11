import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { headers } from "next/headers";

vi.mock("next/headers", () => ({
  cookies: vi.fn(),
  headers: vi.fn(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }) },
  })),
}));

vi.mock("@/env", () => ({
  env: {
    NEXT_PUBLIC_SUPABASE_URL: undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
  },
}));

describe("isE2EAuthBypassEnabled", () => {
  const original = {
    E2E_BYPASS_AUTH: process.env.E2E_BYPASS_AUTH,
    NODE_ENV: process.env.NODE_ENV,
    ALLOW_INSECURE_AUTH_BYPASS: process.env.ALLOW_INSECURE_AUTH_BYPASS,
  };

  afterEach(() => {
    if (original.E2E_BYPASS_AUTH === undefined) delete process.env.E2E_BYPASS_AUTH;
    else process.env.E2E_BYPASS_AUTH = original.E2E_BYPASS_AUTH;

    process.env.NODE_ENV = original.NODE_ENV;

    if (original.ALLOW_INSECURE_AUTH_BYPASS === undefined) {
      delete process.env.ALLOW_INSECURE_AUTH_BYPASS;
    } else {
      process.env.ALLOW_INSECURE_AUTH_BYPASS = original.ALLOW_INSECURE_AUTH_BYPASS;
    }

    vi.resetModules();
  });

  it("is disabled when E2E_BYPASS_AUTH is unset", async () => {
    delete process.env.E2E_BYPASS_AUTH;
    const { isE2EAuthBypassEnabled } = await import("./auth-bypass");
    expect(isE2EAuthBypassEnabled()).toBe(false);
  });

  it("allows bypass outside production when E2E_BYPASS_AUTH=true", async () => {
    process.env.E2E_BYPASS_AUTH = "true";
    process.env.NODE_ENV = "development";
    const { isE2EAuthBypassEnabled } = await import("./auth-bypass");
    expect(isE2EAuthBypassEnabled()).toBe(true);
  });

  it("refuses bypass in production without ALLOW_INSECURE_AUTH_BYPASS", async () => {
    process.env.E2E_BYPASS_AUTH = "true";
    process.env.NODE_ENV = "production";
    delete process.env.ALLOW_INSECURE_AUTH_BYPASS;
    const { isE2EAuthBypassEnabled } = await import("./auth-bypass");
    expect(isE2EAuthBypassEnabled()).toBe(false);
  });

  it("allows production bypass only with explicit insecure opt-in", async () => {
    process.env.E2E_BYPASS_AUTH = "true";
    process.env.NODE_ENV = "production";
    process.env.ALLOW_INSECURE_AUTH_BYPASS = "true";
    const { isE2EAuthBypassEnabled } = await import("./auth-bypass");
    expect(isE2EAuthBypassEnabled()).toBe(true);
  });
});

describe("isLoopbackHost", () => {
  it("recognizes localhost variants", async () => {
    const { isLoopbackHost } = await import("./auth-bypass");
    expect(isLoopbackHost("localhost")).toBe(true);
    expect(isLoopbackHost("127.0.0.1")).toBe(true);
    expect(isLoopbackHost("::1")).toBe(true);
    expect(isLoopbackHost("example.com")).toBe(false);
  });
});

describe("auth() E2E bypass loopback gate", () => {
  const original = {
    E2E_BYPASS_AUTH: process.env.E2E_BYPASS_AUTH,
    NODE_ENV: process.env.NODE_ENV,
    ALLOW_INSECURE_AUTH_BYPASS: process.env.ALLOW_INSECURE_AUTH_BYPASS,
  };

  function mockHosts(host: string | null, forwardedHost: string | null = null) {
    vi.mocked(headers).mockResolvedValue({
      get: (name: string) => {
        if (name.toLowerCase() === "host") return host;
        if (name.toLowerCase() === "x-forwarded-host") return forwardedHost;
        return null;
      },
    } as unknown as Awaited<ReturnType<typeof headers>>);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NODE_ENV = "test";
    delete process.env.ALLOW_INSECURE_AUTH_BYPASS;
  });

  afterEach(() => {
    if (original.E2E_BYPASS_AUTH === undefined) delete process.env.E2E_BYPASS_AUTH;
    else process.env.E2E_BYPASS_AUTH = original.E2E_BYPASS_AUTH;

    process.env.NODE_ENV = original.NODE_ENV;

    if (original.ALLOW_INSECURE_AUTH_BYPASS === undefined) {
      delete process.env.ALLOW_INSECURE_AUTH_BYPASS;
    } else {
      process.env.ALLOW_INSECURE_AUTH_BYPASS = original.ALLOW_INSECURE_AUTH_BYPASS;
    }

    vi.resetModules();
  });

  it("returns the e2e operator on loopback with E2E_BYPASS_AUTH=true", async () => {
    process.env.E2E_BYPASS_AUTH = "true";
    mockHosts("localhost:3000");
    const { auth } = await import("@/auth");
    await expect(auth()).resolves.toMatchObject({
      user: { id: "e2e-bypass-user", email: "e2e@jules.local" },
    });
  });

  it("refuses bypass on non-loopback even with E2E_BYPASS_AUTH=true", async () => {
    process.env.E2E_BYPASS_AUTH = "true";
    mockHosts("example.com");
    const { auth } = await import("@/auth");
    await expect(auth()).resolves.toBeNull();
  });
});
