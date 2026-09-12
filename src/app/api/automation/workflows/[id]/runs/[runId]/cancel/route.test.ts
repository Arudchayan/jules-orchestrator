import { describe, expect, it, vi, beforeEach } from "vitest";

import { auth } from "@/auth";
import prisma from "@/lib/db";

import { POST } from "./route";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  default: {
    user: { findUnique: vi.fn() },
    workflow: { findFirst: vi.fn(), findUnique: vi.fn() },
    workflowRun: { findFirst: vi.fn(), update: vi.fn() },
  },
}));

vi.mock("@/lib/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn(), child: () => ({ error: vi.fn() }) },
}));

const dbUser = {
  id: "user-1",
  email: "operator@example.com",
  teamMemberships: [],
};

function post(body: unknown) {
  return [
    new Request("http://localhost/api/automation/workflows/wf-1/runs/run-1/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }) as never,
    { params: Promise.resolve({ id: "wf-1", runId: "run-1" }) } as never,
  ] as const;
}

function cancelledRun() {
  return {
    id: "run-1",
    workflowId: "wf-1",
    status: "cancelled",
    startedAt: new Date("2026-09-12T00:00:00.000Z"),
    completedAt: new Date("2026-09-12T00:01:00.000Z"),
    error: "Cancelled by operator",
    context: null,
    triggeredBy: "manual",
    triggerData: null,
    workflow: { id: "wf-1", name: "Nightly sweep" },
  };
}

describe("POST /api/automation/workflows/[id]/runs/[runId]/cancel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", email: "operator@example.com", name: null, image: null },
    });
    vi.mocked(prisma.user.findUnique).mockResolvedValue(dbUser as never);
    vi.mocked(prisma.workflow.findFirst).mockResolvedValue({ id: "wf-1" } as never);
  });

  it("rejects unauthenticated requests with 401", async () => {
    vi.mocked(auth).mockResolvedValue(null);
    const [req, ctx] = post({});
    const response = await POST(req, ctx);
    expect(response.status).toBe(401);
  });

  it("returns 404 when the workflow does not exist", async () => {
    vi.mocked(prisma.workflow.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.workflow.findUnique).mockResolvedValue(null);
    const [req, ctx] = post({});
    const response = await POST(req, ctx);
    expect(response.status).toBe(404);
  });

  it("returns 403 for workflows the caller cannot write", async () => {
    vi.mocked(prisma.workflow.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.workflow.findUnique).mockResolvedValue({ id: "wf-1" } as never);
    const [req, ctx] = post({});
    const response = await POST(req, ctx);
    expect(response.status).toBe(403);
  });

  it("returns 404 for unknown runs", async () => {
    vi.mocked(prisma.workflowRun.findFirst).mockResolvedValue(null);
    const [req, ctx] = post({});
    const response = await POST(req, ctx);
    expect(response.status).toBe(404);
  });

  it.each(["completed", "failed", "cancelled"])(
    "refuses to cancel an already-%s run with 409",
    async (status) => {
      vi.mocked(prisma.workflowRun.findFirst).mockResolvedValue({
        id: "run-1",
        status,
      } as never);
      const [req, ctx] = post({});
      const response = await POST(req, ctx);
      expect(response.status).toBe(409);
      expect(vi.mocked(prisma.workflowRun.update)).not.toHaveBeenCalled();
    },
  );

  it("cancels a running run with 200 and records the reason", async () => {
    vi.mocked(prisma.workflowRun.findFirst).mockResolvedValue({
      id: "run-1",
      status: "running",
    } as never);
    vi.mocked(prisma.workflowRun.update).mockResolvedValue(cancelledRun() as never);
    const [req, ctx] = post({ reason: "stuck on flaky test" });
    const response = await POST(req, ctx);
    expect(response.status).toBe(200);
    expect(vi.mocked(prisma.workflowRun.update)).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "run-1" },
        data: expect.objectContaining({ status: "cancelled", error: "stuck on flaky test" }),
      }),
    );
    const body = await response.json();
    expect(body.run).toMatchObject({ id: "run-1", status: "cancelled" });
  });
});
