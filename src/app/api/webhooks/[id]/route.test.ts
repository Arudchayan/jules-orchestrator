import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { DELETE, GET, PATCH } from "./route";
import prisma from "@/lib/db";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/integrations/utils", () => ({
  generateWebhookSecret: vi.fn(() => "generated-secret-1234567890"),
}));

vi.mock("@/lib/db", () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    webhook: {
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

import { auth } from "@/auth";
import { generateWebhookSecret } from "@/lib/integrations/utils";

const mockedAuth = vi.mocked(auth);
const mockedUserFindUnique = vi.mocked(prisma.user.findUnique);
const mockedWebhookFindFirst = vi.mocked(prisma.webhook.findFirst);
const mockedWebhookUpdate = vi.mocked(prisma.webhook.update);
const mockedWebhookDelete = vi.mocked(prisma.webhook.delete);
const TEST_ORIGIN = ["http", "localhost"].join("://");

function makeRequest(path: string, init?: ConstructorParameters<typeof NextRequest>[1]) {
  return new NextRequest(new URL(path, TEST_ORIGIN), init);
}

describe("Webhooks [id] route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 on GET when unauthenticated", async () => {
    mockedAuth.mockResolvedValue(null);
    const req = makeRequest("/api/webhooks/wh-1");

    const response = await GET(req, { params: Promise.resolve({ id: "wh-1" }) });

    expect(response.status).toBe(401);
  });

  it("returns masked secret on GET", async () => {
    mockedAuth.mockResolvedValue({ user: { email: "test@example.com" } } as never);
    mockedUserFindUnique.mockResolvedValue({ id: "user-1" } as never);
    mockedWebhookFindFirst.mockResolvedValue({
      id: "wh-1",
      secret: "abcdef1234567890fedcba",
      workflow: { id: "wf-1", name: "Main" },
      invocations: [],
    } as never);
    const req = makeRequest("/api/webhooks/wh-1");

    const response = await GET(req, { params: Promise.resolve({ id: "wh-1" }) });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.webhook.secret).toContain("...");
  });

  it("regenerates secret on PATCH when requested", async () => {
    mockedAuth.mockResolvedValue({ user: { email: "test@example.com" } } as never);
    mockedUserFindUnique.mockResolvedValue({ id: "user-1" } as never);
    mockedWebhookFindFirst.mockResolvedValue({ id: "wh-1", secret: "old-secret" } as never);
    mockedWebhookUpdate.mockResolvedValue({
      id: "wh-1",
      secret: "generated-secret-1234567890",
      workflow: { id: "wf-1", name: "Main" },
    } as never);
    const req = makeRequest("/api/webhooks/wh-1", {
      method: "PATCH",
      body: JSON.stringify({ regenerateSecret: true }),
      headers: { "content-type": "application/json" },
    });

    const response = await PATCH(req, { params: Promise.resolve({ id: "wh-1" }) });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(generateWebhookSecret).toHaveBeenCalled();
    expect(body.webhook.secret).toBe("generated-secret-1234567890");
  });

  it("deletes owned webhook on DELETE", async () => {
    mockedAuth.mockResolvedValue({ user: { email: "test@example.com" } } as never);
    mockedUserFindUnique.mockResolvedValue({ id: "user-1" } as never);
    mockedWebhookFindFirst.mockResolvedValue({ id: "wh-1" } as never);
    mockedWebhookDelete.mockResolvedValue({ id: "wh-1" } as never);
    const req = makeRequest("/api/webhooks/wh-1", { method: "DELETE" });

    const response = await DELETE(req, { params: Promise.resolve({ id: "wh-1" }) });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
  });
});
