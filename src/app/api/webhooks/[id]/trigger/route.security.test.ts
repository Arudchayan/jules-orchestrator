import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import prisma from "@/lib/db";
import { verifyHmacSignature } from "@/lib/integrations/utils";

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
    }
  },
}));

// Mock Rate Limit
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockReturnValue({ success: true, remaining: 10, resetTime: Date.now() + 1000 }),
  getClientIp: vi.fn().mockReturnValue("127.0.0.1"),
  RATE_LIMITS: { webhook: {} },
  rateLimitHeaders: vi.fn().mockReturnValue({}),
}));

// Mock Utils
vi.mock("@/lib/integrations/utils", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...(actual as Record<string, unknown>),
  verifyHmacSignature: vi.fn(),
  };
});

describe("Webhook Trigger Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.webhookInvocation.create).mockResolvedValue({} as never);
  });

  it("should log unauthenticated payload when an error occurs before verification", async () => {
    // 1. Setup - Mock DB failure
    vi.mocked(prisma.webhook.findUnique).mockRejectedValue(new Error("DB Connection Failed"));

    // 2. Execute - Send request with malicious payload
    const payload = JSON.stringify({ malicious: "data".repeat(100) });
    const req = new NextRequest("http://localhost:3000/api/webhooks/123/trigger", {
      method: "POST",
      body: payload,
      headers: {
        "x-webhook-signature": "somesig",
      },
    });

    // 3. Run Handler
    const params = Promise.resolve({ id: "123" });
    const response = await POST(req, { params });

    // 4. Verify - Check that it logged the payload
    expect(response.status).toBe(500);

    // This assertion confirms the fix:
    // The payload is omitted because verification failed (or didn't complete)
    expect(prisma.webhookInvocation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          webhookId: "123",
          status: "failed",
          payload: "[Payload omitted - Unauthenticated]",
        }),
      })
    );
  });

  it("should log payload when an error occurs AFTER verification", async () => {
    // 1. Setup - Mock DB success for webhook lookup
    const mockWebhook = { id: "123", secret: "secret", isActive: true, workflowId: "wf1", workflow: { name: "Test WF" } };
    vi.mocked(prisma.webhook.findUnique).mockResolvedValue(mockWebhook as never);

    // Mock signature verification success
    vi.mocked(verifyHmacSignature).mockReturnValue(true);

    // Mock DB failure during processing (e.g., workflow creation)
    vi.mocked(prisma.workflowRun.create).mockRejectedValue(new Error("Workflow creation failed"));

    // 2. Execute - Send request with payload
    const payload = JSON.stringify({ event: "test" });
    const req = new NextRequest("http://localhost:3000/api/webhooks/123/trigger", {
      method: "POST",
      body: payload,
      headers: {
        "x-webhook-signature": "valid-sig",
      },
    });

    // 3. Run Handler
    const params = Promise.resolve({ id: "123" });
    const response = await POST(req, { params });

    // 4. Verify
    expect(response.status).toBe(500);
    expect(prisma.webhookInvocation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          webhookId: "123",
          status: "failed",
          payload: payload, // Should be logged because it was verified
        }),
      })
    );
  });
});
