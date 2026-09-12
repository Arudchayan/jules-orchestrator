import { createHmac } from "node:crypto";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { env } from "@/env";
import { handleIntegrationIngress } from "@/modules/integrations/handle-ingress";
import { createSessionFromIntegrationEvent } from "@/modules/integrations";

import { POST } from "./route";

vi.mock("@/env", () => ({
  env: {
    GITHUB_WEBHOOK_SECRET: "github-test-secret",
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

function sign(rawBody: string): string {
  return `sha256=${createHmac("sha256", "github-test-secret").update(rawBody).digest("hex")}`;
}

let nonce = 0;

function request(rawBody: string, overrides: Record<string, string> = {}) {
  nonce += 1;
  return nextRequest("http://localhost/api/webhooks/github", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-hub-signature-256": sign(rawBody),
      "x-github-delivery": `delivery-${nonce}`,
      "x-github-event": "issues",
      ...overrides,
    },
    body: rawBody,
  }) as never;
}

describe("POST /api/webhooks/github", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(handleIntegrationIngress).mockResolvedValue({ persisted: "none" } as never);
  });

  it("rejects bad signatures with 401 and never touches ingress", async () => {
    nonce += 1;
    const response = await POST(
      nextRequest("http://localhost/api/webhooks/github", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-hub-signature-256": "sha256=deadbeef",
          "x-github-delivery": `delivery-${nonce}`,
          "x-github-event": "issues",
        },
        body: JSON.stringify({ action: "opened" }),
      }) as never,
    );
    expect(response.status).toBe(401);
    expect(vi.mocked(handleIntegrationIngress)).not.toHaveBeenCalled();
  });

  it("rejects replayed deliveries with 409", async () => {
    const rawBody = JSON.stringify({ action: "opened" });
    const headers = {
      "Content-Type": "application/json",
      "x-hub-signature-256": sign(rawBody),
      "x-github-delivery": "delivery-replay-h77",
      "x-github-event": "issues",
    };
    const first = await POST(
      nextRequest("http://localhost/api/webhooks/github", {
        method: "POST",
        headers,
        body: rawBody,
      }) as never,
    );
    expect(first.status).toBe(200);
    const second = await POST(
      nextRequest("http://localhost/api/webhooks/github", {
        method: "POST",
        headers,
        body: rawBody,
      }) as never,
    );
    expect(second.status).toBe(409);
    const body = await second.json();
    expect(body.reason).toBe("replay");
  });

  it("rejects malformed JSON with 400", async () => {
    const rawBody = "{not json";
    nonce += 1;
    const response = await POST(
      nextRequest("http://localhost/api/webhooks/github", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-hub-signature-256": sign(rawBody),
          "x-github-delivery": `delivery-${nonce}`,
          "x-github-event": "issues",
        },
        body: rawBody,
      }) as never,
    );
    expect(response.status).toBe(400);
  });

  it("persists events and passes through the deep link", async () => {
    vi.mocked(handleIntegrationIngress).mockResolvedValue({
      persisted: "none",
      deepLink: "http://localhost:3000/inbox",
    } as never);
    const rawBody = JSON.stringify({ action: "labeled" });
    const response = await POST(request(rawBody));
    expect(response.status).toBe(200);
    expect(vi.mocked(handleIntegrationIngress)).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "github", eventType: "issues.labeled" }),
    );
    expect(vi.mocked(createSessionFromIntegrationEvent)).not.toHaveBeenCalled();
    const body = await response.json();
    expect(body).toMatchObject({ ok: true, deepLink: "http://localhost:3000/inbox" });
  });

  it("fans out to session creation only for persisted integration events", async () => {
    vi.mocked(handleIntegrationIngress).mockResolvedValue({
      persisted: "integrationEvent",
      eventId: "evt-1",
      deepLink: "http://localhost:3000/inbox",
    } as never);
    vi.mocked(createSessionFromIntegrationEvent).mockResolvedValue({ action: "created" } as never);
    const rawBody = JSON.stringify({ action: "opened" });
    const response = await POST(request(rawBody));
    expect(response.status).toBe(200);
    expect(vi.mocked(createSessionFromIntegrationEvent)).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "github", eventId: "evt-1" }),
    );
    const body = await response.json();
    expect(body.sessionAction).toBe("created");
  });

  it("sees env secrets (smoke: mock is wired)", () => {
    expect(env.GITHUB_WEBHOOK_SECRET).toBe("github-test-secret");
  });
});
