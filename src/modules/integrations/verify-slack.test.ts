import { describe, expect, it } from "vitest";

import { verifySlackSignature } from "./verify-slack";

describe("verifySlackSignature", () => {
  const rawBody = "{\"type\":\"event_callback\",\"event\":{\"type\":\"app_mention\",\"text\":\"hello\"}}";
  const signingSecret = "slack-signing-secret";
  const timestamp = "1700000000";
  const signature = "v0=a4d138c3cbc5b27942a734a0d6011232465fcb1c20165aeba38c20f4d70bdf42";

  it("accepts a valid Slack v0 HMAC signature fixture", () => {
    expect(
      verifySlackSignature({
        rawBody,
        signingSecret,
        signature,
        timestamp,
        nowSeconds: 1700000100,
      }),
    ).toBe(true);
  });

  it("rejects signatures for a modified body", () => {
    expect(
      verifySlackSignature({
        rawBody: rawBody.replace("hello", "goodbye"),
        signingSecret,
        signature,
        timestamp,
        nowSeconds: 1700000100,
      }),
    ).toBe(false);
  });

  it("rejects replayed requests outside the timestamp tolerance", () => {
    expect(
      verifySlackSignature({
        rawBody,
        signingSecret,
        signature,
        timestamp,
        nowSeconds: 1700001000,
      }),
    ).toBe(false);
  });
});
