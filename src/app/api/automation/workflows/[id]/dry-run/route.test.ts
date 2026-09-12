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
    workflow: { findUnique: vi.fn() },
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
    new Request("http://localhost/api/automation/workflows/wf-1/dry-run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }) as never,
    { params: Promise.resolve({ id: "wf-1" }) } as never,
  ] as const;
}

function workflowWithSteps(steps: Array<Record<string, unknown>>) {
  return {
    id: "wf-1",
    userId: "user-1",
    teamId: null,
    steps: steps.map((step, index) => ({
      id: `step-${index + 1}`,
      type: "notify",
      name: `Step ${index + 1}`,
      config: "{}",
      order: index,
      nextStepId: null,
      conditionTrueStepId: null,
      conditionFalseStepId: null,
      ...step,
    })),
  };
}

describe("POST /api/automation/workflows/[id]/dry-run", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", email: "operator@example.com", name: null, image: null },
    });
    vi.mocked(prisma.user.findUnique).mockResolvedValue(dbUser as never);
  });

  it("rejects unauthenticated requests with 401", async () => {
    vi.mocked(auth).mockResolvedValue(null);
    const [req, ctx] = post({});
    const response = await POST(req, ctx);
    expect(response.status).toBe(401);
  });

  it("returns 404 for unknown workflows", async () => {
    vi.mocked(prisma.workflow.findUnique).mockResolvedValue(null);
    const [req, ctx] = post({});
    const response = await POST(req, ctx);
    expect(response.status).toBe(404);
  });

  it("returns 403 for workflows the caller cannot read", async () => {
    vi.mocked(prisma.workflow.findUnique).mockResolvedValue({
      id: "wf-1",
      userId: "someone-else",
      teamId: null,
      steps: [],
    } as never);
    const [req, ctx] = post({});
    const response = await POST(req, ctx);
    expect(response.status).toBe(403);
  });

  it("validates a linear graph with 200 and echoes the payload", async () => {
    vi.mocked(prisma.workflow.findUnique).mockResolvedValue(
      workflowWithSteps([{ nextStepId: "step-2" }, {}]) as never,
    );
    const [req, ctx] = post({ payload: { branch: "main" } });
    const response = await POST(req, ctx);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.dryRun).toMatchObject({
      valid: true,
      errors: [],
      stepCount: 2,
      payload: { branch: "main" },
    });
  });

  it("returns 422 for a cyclic graph without executing anything", async () => {
    vi.mocked(prisma.workflow.findUnique).mockResolvedValue(
      workflowWithSteps([{ nextStepId: "step-1" }]) as never,
    );
    const [req, ctx] = post({});
    const response = await POST(req, ctx);
    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.dryRun.valid).toBe(false);
    expect(body.dryRun.errors.length).toBeGreaterThan(0);
  });
});
