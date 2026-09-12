import { createHmac } from "node:crypto";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { handleIntegrationIngress } from "@/modules/integrations/handle-ingress";
import { createSessionFromIntegrationEvent } from "@/modules/integrations";

import { POST } from "./route";

vi.mock("@/env", () => ({
  env: {
    SLACK_SIGNING_SECRET: "slack-test-secret",
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  },
}));

vi.mock("@/lib/db", () => ({
  default: {},
}));

vi.mock("@/lib/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn(), child: () => ({ error: vi.fn() }) },
}));

vi.mock("@/modules/integrations/handle-ingress", () => ({
  handleIntegrationIngress: vi.fn(),
}));

vi.mock("@/modules/integrations", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/integrations")>();
  return { ...actual, createSessionFromIntegrationEvent: vi.fn() };
});

function nextRequest(url: string, init: RequestInit): never {
  const req = new Request(url, init);
  return Object.assign(req, { nextUrl: new URL(url) }) as never;
}

function sign(rawBody: string, timestamp: string): string {
  const base = `v0:${timestamp}:${rawBody}`;
  return `v0=${createHmac("sha256", "slack-test-secret").update(base).digest("hex")}`;
}

function freshTimestamp(): string {
  return String(Math.floor(Date.now() / 1000));
}

function request(rawBody: string, contentType = "application/json") {
  const timestamp = freshTimestamp();
  return nextRequest("http://localhost/api/webhooks/slack", {
    method: "POST",
    headers: {
      "Content-Type": contentType,
      "x-slack-request-timestamp": timestamp,
      "x-slack-signature": sign(rawBody, timestamp),
    },
    body: rawBody,
  }) as never;
}

describe("POST /api/webhooks/slack", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(handleIntegrationIngress).mockResolvedValue({ persisted: "none" } as never);
  });

  it("rejects bad signatures with 401 and never touches ingress", async () => {
    const response = await POST(
      nextRequest("http://localhost/api/webhooks/slack", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-slack-request-timestamp": freshTimestamp(),
          "x-slack-signature": "v0=deadbeef",
        },
        body: JSON.stringify({ type: "event_callback" }),
      }) as never,
    );
    expect(response.status).toBe(401);
    expect(vi.mocked(handleIntegrationIngress)).not.toHaveBeenCalled();
  });

  it("answers Slack url_verification challenges as plaintext", async () => {
    const rawBody = JSON.stringify({ type: "url_verification", challenge: "challenge-abc" });
    const response = await POST(request(rawBody));
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("challenge-abc");
    expect(vi.mocked(handleIntegrationIngress)).not.toHaveBeenCalled();
  });

  it("rejects replayed signatures with 409", async () => {
    const rawBody = JSON.stringify({ type: "event_callback", event: { type: "app_mention" } });
    const timestamp = freshTimestamp();
    const headers = {
      "Content-Type": "application/json",
      "x-slack-request-timestamp": timestamp,
      "x-slack-signature": sign(rawBody, timestamp),
    };
    const init = { method: "POST", headers, body: rawBody } as const;
    const first = await POST(nextRequest("http://localhost/api/webhooks/slack", init) as never);
    expect(first.status).toBe(200);
    const second = await POST(nextRequest("http://localhost/api/webhooks/slack", init) as never);
    expect(second.status).toBe(409);
  });

  it("maps event_callback payloads to dotted event types", async () => {
    // Unique marker: same-second runs must not share a signature nonce with the replay test.
    const rawBody = JSON.stringify({
      type: "event_callback",
      event: { type: "app_mention" },
      event_id: "h77-dotted-type",
    });
    const response = await POST(request(rawBody));
    expect(response.status).toBe(200);
    expect(vi.mocked(handleIntegrationIngress)).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "slack", eventType: "event_callback.app_mention" }),
    );
  });

  it("answers slash commands ephemerally without session fan-out", async () => {
    const rawBody = "command=%2Fjules&text=status";
    const timestamp = freshTimestamp();
    const response = await POST(
      nextRequest("http://localhost/api/webhooks/slack", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "x-slack-request-timestamp": timestamp,
          "x-slack-signature": sign(rawBody, timestamp),
        },
        body: rawBody,
      }) as never,
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.response_type).toBe("ephemeral");
    expect(vi.mocked(createSessionFromIntegrationEvent)).not.toHaveBeenCalled();
  });
});
