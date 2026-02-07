import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "./route";
import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import crypto from "crypto";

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

// Mock rate limiter
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockReturnValue({ success: true, remaining: 10, resetTime: Date.now() + 60000 }),
  getClientIp: vi.fn().mockReturnValue("127.0.0.1"),
  RATE_LIMITS: { webhook: {} },
  rateLimitHeaders: vi.fn().mockReturnValue({}),
}));

const mockedWebhookFindUnique = vi.mocked(prisma.webhook.findUnique);
const mockedWebhookInvocationCreate = vi.mocked(prisma.webhookInvocation.create);

function generateSignature(payload: string, secret: string) {
  return crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

describe("Webhook Trigger Performance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should respond quickly even if logging is slow", async () => {
    const webhookId = "perf-webhook-id";
    const secret = "perf-secret";
    const payloadObj = { data: "perf data" };
    const payloadStr = JSON.stringify(payloadObj);
    const signature = generateSignature(payloadStr, secret);

    mockedWebhookFindUnique.mockResolvedValue({
      id: webhookId,
      secret: secret,
      isActive: true,
      workflowId: null,
    });

    // Simulate slow database write (100ms)
    mockedWebhookInvocationCreate.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return { id: "log-id", webhookId, payload: "", headers: "", source: "", status: "success", response: "", createdAt: new Date() };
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

    const start = performance.now();
    await POST(req, { params });
    const end = performance.now();

    const duration = end - start;
    console.log(`Webhook trigger duration: ${duration.toFixed(2)}ms`);

    // With optimization, duration should be significantly less than 100ms
    // We set a conservative threshold of 50ms (usually it should be <10ms)
    expect(duration).toBeLessThan(50);
  });
});
