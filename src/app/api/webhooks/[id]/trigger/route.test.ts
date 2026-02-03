import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "./route";
import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import crypto from "crypto";
import { checkRateLimit } from "@/lib/rate-limit";

// Mock Prisma
vi.mock("@/lib/db", () => ({
  default: {
    webhook: {
      findUnique: vi.fn(),
    },
    webhookInvocation: {
      create: vi.fn(),
    },
    workflowRun: {
      create: vi.fn(),
    },
    session: {
      create: vi.fn(),
    },
  },
}));

// Mock rate limiter to always succeed
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockReturnValue({ success: true, remaining: 10, resetTime: Date.now() + 60000 }),
  getClientIp: vi.fn().mockReturnValue("127.0.0.1"),
  RATE_LIMITS: { webhook: {} },
  rateLimitHeaders: vi.fn().mockReturnValue({}),
}));

// Helper to generate signature
function generateSignature(payload: string, secret: string) {
  return crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

const mockedWebhookFindUnique = vi.mocked(prisma.webhook.findUnique);
const mockedWebhookInvocationCreate = vi.mocked(prisma.webhookInvocation.create);

describe("Webhook Trigger Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("PROTECTION: sanitizes payload when signature is invalid", async () => {
    const webhookId = "test-webhook-id";
    const largePayload = "x".repeat(5000);

    mockedWebhookFindUnique.mockResolvedValue({
      id: webhookId,
      secret: "correct-secret",
      isActive: true,
    });

    const req = new NextRequest(`http://localhost/api/webhooks/${webhookId}/trigger`, {
      method: "POST",
      body: largePayload,
      headers: {
        "x-webhook-signature": "invalid-signature",
        "content-type": "application/json",
      },
    });

    const params = Promise.resolve({ id: webhookId });
    const response = await POST(req, { params });

    expect(response.status).toBe(401);

    const createCallArgs = mockedWebhookInvocationCreate.mock.calls[0][0];
    expect(createCallArgs.data.status).toBe("failed");
    expect(createCallArgs.data.payload).toBe("");
  });

  it("PROTECTION: sanitizes payload when signature is missing", async () => {
    const webhookId = "test-webhook-id";
    const largePayload = "y".repeat(5000);

    mockedWebhookFindUnique.mockResolvedValue({
      id: webhookId,
      secret: "correct-secret",
      isActive: true,
    });

    const req = new NextRequest(`http://localhost/api/webhooks/${webhookId}/trigger`, {
      method: "POST",
      body: largePayload,
      headers: {
        "content-type": "application/json",
      },
    });

    const params = Promise.resolve({ id: webhookId });
    const response = await POST(req, { params });

    expect(response.status).toBe(401);

    const createCallArgs = mockedWebhookInvocationCreate.mock.calls[0][0];
    expect(createCallArgs.data.status).toBe("failed");
    expect(createCallArgs.data.payload).toBe("");
  });

  it("HAPPY PATH: logs full payload when signature is valid", async () => {
    const webhookId = "test-webhook-id";
    const secret = "correct-secret";
    const payloadObj = { key: "value", data: "some data" };
    const payloadStr = JSON.stringify(payloadObj);
    const signature = generateSignature(payloadStr, secret);

    mockedWebhookFindUnique.mockResolvedValue({
      id: webhookId,
      secret: secret,
      isActive: true,
      workflowId: null, // No workflow, simpler path
    });

    const req = new NextRequest(`http://localhost/api/webhooks/${webhookId}/trigger`, {
      method: "POST",
      body: payloadStr,
      headers: {
        "x-webhook-signature": signature,
        "content-type": "application/json",
      },
    });

    const params = Promise.resolve({ id: webhookId });
    const response = await POST(req, { params });

    expect(response.status).toBe(200);

    // Verify successful log contains payload
    const createCallArgs = mockedWebhookInvocationCreate.mock.calls[0][0];
    expect(createCallArgs.data.status).toBe("success");
    expect(createCallArgs.data.payload).toBe(payloadStr);
  });

  it("PROTECTION: applies rate limit by webhook ID", async () => {
    const webhookId = "test-webhook-id";
    const secret = "correct-secret";
    const payloadStr = "{}";
    const signature = generateSignature(payloadStr, secret);

    mockedWebhookFindUnique.mockResolvedValue({
      id: webhookId,
      secret: secret,
      isActive: true,
      workflowId: null,
    });

    const req = new NextRequest(`http://localhost/api/webhooks/${webhookId}/trigger`, {
      method: "POST",
      body: payloadStr,
      headers: {
        "x-webhook-signature": signature,
      },
    });

    const params = Promise.resolve({ id: webhookId });
    await POST(req, { params });

    expect(checkRateLimit).toHaveBeenCalledWith(
      `webhook:trigger:${webhookId}`,
      expect.anything()
    );
  });
});
