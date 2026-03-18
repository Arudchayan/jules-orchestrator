import { describe, expect, it } from "vitest";

import { logFormatter } from "./logger";

describe("logger redaction", () => {
  it("should have a log formatter defined", () => {
    expect(logFormatter).toBeDefined();
    expect(typeof logFormatter).toBe("function");
  });

  it("should redact API keys from simple objects", () => {
    const obj = {
      msg: "Connecting to database",
      apiKey: "sk_live_abc1234567890abcdefghijklmnopqrstuvwxyz",
      safeValue: "hello world"
    };

    const redacted = logFormatter(obj);

    expect(redacted.apiKey).toContain("[REDACTED");
    expect(redacted.apiKey).not.toContain("sk_live_abc1234567890");
    expect(redacted.safeValue).toBe("hello world");
    expect(redacted.msg).toBe("Connecting to database");
  });

  it("should redact API keys from nested objects", () => {
    const obj = {
      user: {
        id: "123",
        credentials: {
          aws: "AKIAIOSFODNN7EXAMPLE",
          github: "ghp_abcdefghijklmnopqrstuvwxyz1234567890"
        }
      }
    };

    const redacted = logFormatter(obj) as Record<string, unknown>;

    expect(((redacted.user as Record<string, unknown>).credentials as Record<string, string>).aws).toContain("[REDACTED");
    expect(((redacted.user as Record<string, unknown>).credentials as Record<string, string>).aws).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(redacted.user.credentials.github).toContain("[REDACTED");
    expect(redacted.user.credentials.github).not.toContain("ghp_abcdefghijklmnopqrstuvwxyz1234567890");
  });

  it("should redact API keys from arrays", () => {
    const obj = {
      tokens: ["ghp_1234567890abcdefghijklmnopqrstuvwxyz", "safe_token"]
    };

    const redacted = logFormatter(obj) as Record<string, unknown>;

    expect((redacted.tokens as string[])[0]).toContain("[REDACTED");
    expect(redacted.tokens[1]).toBe("safe_token");
  });

  it("should redact API keys from error objects", () => {
    const error = new Error("Failed with token xoxb-123456789012-1234567890123-abcdefghijklmnopqrstuvwx");
    const obj = { err: error };

    const redacted = logFormatter(obj) as Record<string, unknown>;

    expect((redacted.err as Record<string, string>).message).toContain("[REDACTED");
    expect((redacted.err as Record<string, string>).message).not.toContain("xoxb-");

    if (redacted.err.stack) {
      expect((redacted.err as Record<string, string>).stack).toContain("[REDACTED");
      expect((redacted.err as Record<string, string>).stack).not.toContain("xoxb-");
    }
  });

  it("should redact API keys from the msg property", () => {
    const obj = {
      msg: "Failed with token xoxb-123456789012-1234567890123-abcdefghijklmnopqrstuvwx"
    };

    const redacted = logFormatter(obj) as Record<string, unknown>;

    expect(redacted.msg).toContain("[REDACTED");
    expect(redacted.msg).not.toContain("xoxb-");
  });
});
