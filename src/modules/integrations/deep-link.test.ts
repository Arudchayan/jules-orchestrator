import { describe, expect, it } from "vitest";

import {
  buildInboxDeepLink,
  buildIngressDeepLink,
  buildSessionDeepLink,
} from "./deep-link";

describe("integration deep links", () => {
  it("builds an inbox link from the configured app URL", () => {
    expect(buildInboxDeepLink("https://ops.example.com", "github")).toBe(
      "https://ops.example.com/inbox?source=github",
    );
  });

  it("builds a session link without duplicating slashes", () => {
    expect(buildSessionDeepLink("https://ops.example.com/", "session-123")).toBe(
      "https://ops.example.com/sessions/session-123",
    );
  });

  it("prefers a session link when a webhook payload carries a session id", () => {
    expect(
      buildIngressDeepLink({
        appUrl: "https://ops.example.com",
        provider: "slack",
        payload: { event: { sessionId: "session-456" } },
      }),
    ).toBe("https://ops.example.com/sessions/session-456");
  });

  it("returns undefined when no app URL is configured", () => {
    expect(
      buildIngressDeepLink({
        appUrl: undefined,
        provider: "linear",
        payload: { type: "Issue" },
      }),
    ).toBeUndefined();
  });
});
