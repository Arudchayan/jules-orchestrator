import { afterEach, describe, expect, it, vi } from "vitest";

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

describe("isTrustedLoopbackRequest host-header guard", () => {
  it("allows a loopback Host without X-Forwarded-Host", async () => {
    const { isTrustedLoopbackRequest } = await import("./auth-bypass");
    expect(isTrustedLoopbackRequest("localhost:3000")).toBe(true);
    expect(isTrustedLoopbackRequest("127.0.0.1:3000")).toBe(true);
    expect(isTrustedLoopbackRequest("[::1]:3000")).toBe(true);
    expect(isTrustedLoopbackRequest("LOCALHOST")).toBe(true);
  });

  it("allows a loopback Host with a matching loopback X-Forwarded-Host", async () => {
    const { isTrustedLoopbackRequest } = await import("./auth-bypass");
    expect(isTrustedLoopbackRequest("localhost:3000", "localhost")).toBe(true);
    expect(isTrustedLoopbackRequest("127.0.0.1", "127.0.0.1:443")).toBe(true);
  });

  it("refuses a spoofed X-Forwarded-Host: localhost on an external Host", async () => {
    const { isTrustedLoopbackRequest } = await import("./auth-bypass");
    expect(isTrustedLoopbackRequest("example.com", "localhost")).toBe(false);
    expect(isTrustedLoopbackRequest("jules.example.com:443", "localhost")).toBe(false);
  });

  it("refuses X-Forwarded-Host alone without a loopback Host", async () => {
    const { isTrustedLoopbackRequest } = await import("./auth-bypass");
    expect(isTrustedLoopbackRequest(null, "localhost")).toBe(false);
    expect(isTrustedLoopbackRequest("", "localhost")).toBe(false);
    expect(isTrustedLoopbackRequest(undefined, "localhost")).toBe(false);
  });

  it("fails closed on a mismatched X-Forwarded-Host even with a loopback Host", async () => {
    const { isTrustedLoopbackRequest } = await import("./auth-bypass");
    expect(isTrustedLoopbackRequest("localhost", "evil.example.com")).toBe(false);
    expect(isTrustedLoopbackRequest("localhost", null)).toBe(true);
    expect(isTrustedLoopbackRequest("localhost", "")).toBe(true);
  });

  it("refuses non-loopback and missing hosts", async () => {
    const { isTrustedLoopbackRequest } = await import("./auth-bypass");
    expect(isTrustedLoopbackRequest("example.com")).toBe(false);
    expect(isTrustedLoopbackRequest("app:3000")).toBe(false);
    expect(isTrustedLoopbackRequest(null)).toBe(false);
  });
});
