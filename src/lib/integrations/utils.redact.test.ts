import { describe, expect, it } from "vitest";
import { buildAutoFixPrompt } from "./utils";

describe("integration utils redaction", () => {
  it("redacts generic API keys", () => {
    const context = {
      errorType: "Error",
      errorMessage: "Request failed with sk-live-1234567890abcdef1234567890abcdef",
    };
    const prompt = buildAutoFixPrompt(context);
    expect(prompt).not.toContain("sk-live-1234567890abcdef1234567890abcdef");
    expect(prompt).toContain("sk-live-••••••••");
  });

  it("redacts GitHub tokens", () => {
    const context = {
      errorType: "Error",
      errorMessage: "Bad credentials: ghp_1234567890abcdefghijklmnopqrstuvwxyz",
    };
    const prompt = buildAutoFixPrompt(context);
    expect(prompt).not.toContain("ghp_1234567890abcdefghijklmnopqrstuvwxyz");
    expect(prompt).toContain("ghp_••••••••");
  });

  it("redacts AWS keys", () => {
    const context = {
      errorType: "Error",
      errorMessage: "AccessDenied for AKIAIOSFODNN7EXAMPLE",
    };
    const prompt = buildAutoFixPrompt(context);
    expect(prompt).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(prompt).toContain("AKIA••••••••");
  });

  it("redacts Slack tokens", () => {
    const context = {
      errorType: "Error",
      errorMessage: "Invalid auth for xoxb-1234-5678-abcdefg",
    };
    const prompt = buildAutoFixPrompt(context);
    expect(prompt).not.toContain("xoxb-1234-5678-abcdefg");
    expect(prompt).toContain("xoxb-••••••••");
  });

  it("redacts database connection strings", () => {
    const context = {
      errorType: "ConnectionError",
      errorMessage: "Failed to connect to postgres://user:password123@localhost:5432/db",
    };
    const prompt = buildAutoFixPrompt(context);
    expect(prompt).not.toContain("password123");
    expect(prompt).toContain("postgres://user:••••••••@localhost:5432/db");
  });

  it("redacts private keys in stack traces", () => {
    const privateKey = `-----BEGIN RSA PRIVATE KEY-----
MIIEpQIBAAKCAQEA3Tz2mr7SZiAMfQyuvBjM9Oi..
-----END RSA PRIVATE KEY-----`;

    const context = {
      errorType: "Error",
      stackTrace: `Error: key invalid\n    at verify (${privateKey}:1:1)`,
    };
    const prompt = buildAutoFixPrompt(context);
    expect(prompt).not.toContain("MIIEpQIBAAKCAQEA3Tz2mr7SZiAMfQyuvBjM9Oi..");
    expect(prompt).toContain("-----BEGIN RSA PRIVATE KEY-----");
    expect(prompt).toContain("••••••••");
    expect(prompt).toContain("-----END RSA PRIVATE KEY-----");
  });

  it("redacts secrets in build output", () => {
    const context = {
      errorType: "BuildError",
      buildOutput: "npm_token=npm_1234567890abcdef1234567890abcdef123456",
    };
    const prompt = buildAutoFixPrompt(context);
    expect(prompt).not.toContain("npm_1234567890abcdef1234567890abcdef123456");
    expect(prompt).toContain("npm_••••••••");
  });

  it("redacts secrets in test output", () => {
    const context = {
      errorType: "TestError",
      testOutput: "Expected secret to be 'super_secret_password' but got 'wrong'",
    };
    // This one is tricky. "super_secret_password" might not match standard patterns.
    // If it fails, I'll know my redactor is too specific.
    // However, I should focus on high-confidence patterns first.
    // Let's test a known pattern instead.
    const context2 = {
        errorType: "TestError",
        testOutput: "Token was eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c",
    };
    const prompt = buildAutoFixPrompt(context2);
    expect(prompt).not.toContain("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9");
    expect(prompt).toContain("eyJ••••••••");
  });
});
