import { createHmac } from "node:crypto";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { handleIntegrationIngress } from "@/modules/integrations/handle-ingress";
import { createSessionFromIntegrationEvent } from "@/modules/integrations";

import { POST } from "./route";

vi.mock("@/env", () => ({
  env: {
    LINEAR_WEBHOOK_SECRET: "linear-test-secret",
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
  return `sha256=${createHmac("sha256", "linear-test-secret").update(rawBody).digest("hex")}`;
}

let nonce = 0;

function request(rawBody: string, overrides: Record<string, string> = {}) {
  nonce += 1;
  return nextRequest("http://localhost/api/webhooks/linear", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "linear-signature": sign(rawBody),
      "linear-delivery": `linear-delivery-${nonce}`,
      ...overrides,
    },
    body: rawBody,
  }) as never;
}

describe("POST /api/webhooks/linear", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(handleIntegrationIngress).mockResolvedValue({ persisted: "none" } as never);
  });

  it("rejects bad signatures with 401 and never touches ingress", async () => {
    nonce += 1;
    const response = await POST(
      nextRequest("http://localhost/api/webhooks/linear", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "linear-signature": "sha256=deadbeef",
          "linear-delivery": `linear-delivery-${nonce}`,
        },
        body: JSON.stringify({ type: "Issue", action: "create" }),
      }) as never,
    );
    expect(response.status).toBe(401);
    expect(vi.mocked(handleIntegrationIngress)).not.toHaveBeenCalled();
  });

  it("rejects replayed deliveries with 409", async () => {
    const rawBody = JSON.stringify({ type: "Issue", action: "create" });
    const headers = {
      "Content-Type": "application/json",
      "linear-signature": sign(rawBody),
      "linear-delivery": "linear-delivery-replay-h77",
    };
    const init = { method: "POST", headers, body: rawBody } as const;
    const first = await POST(nextRequest("http://localhost/api/webhooks/linear", init) as never);
    expect(first.status).toBe(200);
    const second = await POST(nextRequest("http://localhost/api/webhooks/linear", init) as never);
    expect(second.status).toBe(409);
    const body = await second.json();
    expect(body.reason).toBe("replay");
  });

  it("maps payloads to dotted event types and returns ok", async () => {
    const rawBody = JSON.stringify({ type: "Issue", action: "update" });
    const response = await POST(request(rawBody));
    expect(response.status).toBe(200);
    expect(vi.mocked(handleIntegrationIngress)).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "linear", eventType: "Issue.update" }),
    );
    const body = await response.json();
    expect(body.ok).toBe(true);
  });

  it("reports session fan-out with the Linear comment flag", async () => {
    vi.mocked(handleIntegrationIngress).mockResolvedValue({
      persisted: "integrationEvent",
      eventId: "evt-linear-1",
    } as never);
    vi.mocked(createSessionFromIntegrationEvent).mockResolvedValue({
      action: "created",
      commentPosted: true,
    } as never);
    const rawBody = JSON.stringify({ type: "Comment", action: "create" });
    const response = await POST(request(rawBody));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ sessionAction: "created", commentPosted: true });
  });
});
