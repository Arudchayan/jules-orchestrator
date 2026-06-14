import { describe, expect, it } from "vitest";
import { redactSecrets } from "./utils";

describe("redactSecrets", () => {
  it("redacts generic secrets with equals sign", () => {
    const text = "API_KEY=SAMPLE_REDACTION_TEST_VALUE and other text";
    expect(redactSecrets(text)).toBe("API_KEY=[REDACTED] and other text");
  });

  it("redacts generic secrets with colon", () => {
    const text = "token: SAMPLE_REDACTION_TEST_VALUE";
    expect(redactSecrets(text)).toBe("token: [REDACTED]");
  });

  it("redacts AWS access keys", () => {
    const text = "Found AWS key AKIAIOSFODNN7EXAMPLE in code";
    expect(redactSecrets(text)).toBe("Found AWS key [REDACTED_AWS_KEY_ID] in code");
  });

  it("redacts GitHub tokens", () => {
    const text = "github token ghp_abcdefghijklmnopqrstuvwxyz0123456789";
    expect(redactSecrets(text)).toBe("github token [REDACTED_GITHUB_TOKEN]");
  });

  it("redacts Slack tokens", () => {
    const text = "slack token xoxb-SAMPLE-SLACK-TOKEN";
    expect(redactSecrets(text)).toBe("slack token [REDACTED_SLACK_TOKEN]");
  });

  it("redacts Stripe keys", () => {
    const text = "stripe sk_test_Abcdefghijklmnopqrstuvwx1234";
    expect(redactSecrets(text)).toBe("stripe [REDACTED_STRIPE_KEY]");
  });

  it("redacts JWT tokens", () => {
    const text = "jwt eyJhbGciOiJIUzI1NiJ9.eyJ0ZXN0IjoiZGF0YSJ9.abc123signature";
    expect(redactSecrets(text)).toBe("jwt [REDACTED_JWT]");
  });

  it("returns empty string for undefined input", () => {
    expect(redactSecrets(undefined)).toBe("");
  });

  it("handles text with no secrets without changes", () => {
    const text = "No secrets here!";
    expect(redactSecrets(text)).toBe("No secrets here!");
  });
});
