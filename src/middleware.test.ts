import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getUser = vi.fn();
const supabaseState = vi.hoisted(() => ({
  cookieConfig: null as null | {
    setAll: (
      cookies: Array<{
        name: string;
        value: string;
        options?: Record<string, unknown>;
      }>,
    ) => void;
  },
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    options: {
      cookies: {
        setAll: (
          cookies: Array<{
            name: string;
            value: string;
            options?: Record<string, unknown>;
          }>,
        ) => void;
      };
    },
  ) => {
    supabaseState.cookieConfig = options.cookies;
    return {
      auth: { getUser },
    };
  },
}));

describe("middleware edge env isolation", () => {
  const original = {
    NODE_ENV: process.env.NODE_ENV,
    INTEGRATION_CONFIG_ENCRYPTION_KEY: process.env.INTEGRATION_CONFIG_ENCRYPTION_KEY,
    DATABASE_URL: process.env.DATABASE_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    E2E_BYPASS_AUTH: process.env.E2E_BYPASS_AUTH,
    ALLOW_INSECURE_AUTH_BYPASS: process.env.ALLOW_INSECURE_AUTH_BYPASS,
    SKIP_ENV_VALIDATION: process.env.SKIP_ENV_VALIDATION,
  };

  beforeEach(() => {
    vi.resetModules();
    getUser.mockReset();
    // Reproduce production crash conditions from dpl_CVfKG2PPTczYJ1FetGDwBrTGJBCa:
    // NODE_ENV=production and INTEGRATION_CONFIG_ENCRYPTION_KEY unset.
    // Middleware must not import @/env (which would throw on Edge where isServer=true).
    process.env.NODE_ENV = "production";
    delete process.env.INTEGRATION_CONFIG_ENCRYPTION_KEY;
    delete process.env.SKIP_ENV_VALIDATION;
    delete process.env.E2E_BYPASS_AUTH;
    delete process.env.ALLOW_INSECURE_AUTH_BYPASS;
    process.env.DATABASE_URL = "postgresql://postgres:password@db.example.com:5432/postgres";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  });

  afterEach(() => {
    process.env.NODE_ENV = original.NODE_ENV;
    for (const key of [
      "INTEGRATION_CONFIG_ENCRYPTION_KEY",
      "DATABASE_URL",
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "E2E_BYPASS_AUTH",
      "ALLOW_INSECURE_AUTH_BYPASS",
      "SKIP_ENV_VALIDATION",
    ] as const) {
      const value = original[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("loads and runs without throwing when INTEGRATION_CONFIG_ENCRYPTION_KEY is missing", async () => {
    getUser.mockResolvedValue({ data: { user: null } });

    const middleware = (await import("./middleware")).default;
    const req = new NextRequest("https://jules.arudchayan.com/");
    const res = await middleware(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://jules.arudchayan.com/login");
  });

  it("returns controlled 503 when public Supabase env vars are missing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const middleware = (await import("./middleware")).default;
    const req = new NextRequest("https://jules.arudchayan.com/");
    const res = await middleware(req);

    expect(res.status).toBe(503);
    await expect(res.text()).resolves.toMatch(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("does not bypass auth for a spoofed X-Forwarded-Host: localhost on an external host", async () => {
    process.env.E2E_BYPASS_AUTH = "true";
    process.env.NODE_ENV = "test";
    getUser.mockResolvedValue({ data: { user: null } });

    const middleware = (await import("./middleware")).default;
    const req = new NextRequest("https://jules.arudchayan.com/", {
      headers: { "x-forwarded-host": "localhost" },
    });
    // Authoritative Host stays external while X-Forwarded-Host is spoofed.
    req.headers.set("host", "jules.arudchayan.com");
    const res = await middleware(req);

    expect(getUser).toHaveBeenCalled();
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://jules.arudchayan.com/login");
  });

  it("still bypasses auth on a real loopback host", async () => {
    process.env.E2E_BYPASS_AUTH = "true";
    process.env.NODE_ENV = "test";
    getUser.mockResolvedValue({ data: { user: null } });

    const middleware = (await import("./middleware")).default;
    const req = new NextRequest("http://localhost:3000/");
    req.headers.set("host", "localhost:3000");
    const res = await middleware(req);

    expect(getUser).not.toHaveBeenCalled();
    expect(res.status).toBe(200);
  });

  it("propagates refreshed Supabase cookies on authenticated pass-through", async () => {
    supabaseState.cookieConfig = null;
    getUser.mockImplementation(async () => {
      supabaseState.cookieConfig?.setAll([
        {
          name: "sb-access-token",
          value: "refreshed-token",
          options: { path: "/", httpOnly: true, sameSite: "lax" },
        },
      ]);
      return { data: { user: { id: "user-1", email: "u@example.com" } } };
    });

    const middleware = (await import("./middleware")).default;
    const req = new NextRequest("https://jules.arudchayan.com/inbox");
    const res = await middleware(req);

    expect(res.status).toBe(200);
    expect(res.headers.getSetCookie().join(";")).toContain("sb-access-token=refreshed-token");
  });

  it("propagates refreshed Supabase cookies on redirects", async () => {
    supabaseState.cookieConfig = null;
    getUser.mockImplementation(async () => {
      supabaseState.cookieConfig?.setAll([
        {
          name: "sb-refresh-token",
          value: "rotated-token",
          options: { path: "/", httpOnly: true, sameSite: "lax" },
        },
      ]);
      return { data: { user: null } };
    });

    const middleware = (await import("./middleware")).default;
    const req = new NextRequest("https://jules.arudchayan.com/inbox");
    const res = await middleware(req);

    expect(res.status).toBe(307);
    expect(res.headers.getSetCookie().join(";")).toContain("sb-refresh-token=rotated-token");
  });
});
