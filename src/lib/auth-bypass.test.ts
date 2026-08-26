import { afterEach, describe, expect, it, vi } from "vitest";

const envState = vi.hoisted(() => ({
  E2E_BYPASS_AUTH: undefined as string | undefined,
  NODE_ENV: "test" as "development" | "test" | "production",
}));

vi.mock("@/env", () => ({
  env: envState,
}));

describe("isE2EAuthBypassEnabled", () => {
  afterEach(() => {
    envState.E2E_BYPASS_AUTH = undefined;
    envState.NODE_ENV = "test";
    delete process.env.ALLOW_INSECURE_AUTH_BYPASS;
    vi.resetModules();
  });

  it("is disabled when E2E_BYPASS_AUTH is unset", async () => {
    const { isE2EAuthBypassEnabled } = await import("./auth-bypass");
    expect(isE2EAuthBypassEnabled()).toBe(false);
  });

  it("allows bypass outside production when E2E_BYPASS_AUTH=true", async () => {
    envState.E2E_BYPASS_AUTH = "true";
    envState.NODE_ENV = "development";
    const { isE2EAuthBypassEnabled } = await import("./auth-bypass");
    expect(isE2EAuthBypassEnabled()).toBe(true);
  });

  it("refuses bypass in production without ALLOW_INSECURE_AUTH_BYPASS", async () => {
    envState.E2E_BYPASS_AUTH = "true";
    envState.NODE_ENV = "production";
    const { isE2EAuthBypassEnabled } = await import("./auth-bypass");
    expect(isE2EAuthBypassEnabled()).toBe(false);
  });

  it("allows production bypass only with explicit insecure opt-in", async () => {
    envState.E2E_BYPASS_AUTH = "true";
    envState.NODE_ENV = "production";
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
