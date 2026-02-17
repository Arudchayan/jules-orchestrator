import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";
import prisma from "@/lib/db";
import { calculateSessionMetrics } from "@/lib/analytics";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/analytics", () => ({
  calculateSessionMetrics: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  default: {
    session: {
      findMany: vi.fn(),
    },
    integrationEvent: {
      groupBy: vi.fn(),
    },
    workflowRun: {
      groupBy: vi.fn(),
    },
  },
}));

import { auth } from "@/auth";

const mockedAuth = vi.mocked(auth);
const mockedSessionFindMany = vi.mocked(prisma.session.findMany);
const mockedIntegrationEventGroupBy = vi.mocked(prisma.integrationEvent.groupBy);
const mockedWorkflowRunGroupBy = vi.mocked(prisma.workflowRun.groupBy);
const mockedCalculateSessionMetrics = vi.mocked(calculateSessionMetrics);
const TEST_ORIGIN = ["http", "localhost"].join("://");

function makeRequest(days = 7) {
  return new NextRequest(new URL(`/api/analytics?days=${days}`, TEST_ORIGIN));
}

describe("Analytics API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 for unauthenticated requests", async () => {
    mockedAuth.mockResolvedValue(null);

    const response = await GET(makeRequest(7));

    expect(response.status).toBe(401);
  });

  it("returns analytics payload for authenticated requests", async () => {
    mockedAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
    mockedSessionFindMany.mockResolvedValue([] as never);
    mockedCalculateSessionMetrics.mockReturnValue({
      sessions: { total: 3, completed: 2, failed: 1, active: 0, successRate: 66.7 },
      usage: { tokens: 1000, estimatedCost: 1.23 },
      byTrigger: { MANUAL: 2, WEBHOOK: 1 },
      dailyBreakdown: [{ date: "2026-02-16", count: 3 }],
    } as never);
    mockedIntegrationEventGroupBy.mockResolvedValue([
      { eventType: "push", _count: { eventType: 2 } },
    ] as never);
    mockedWorkflowRunGroupBy.mockResolvedValue([
      { status: "completed", _count: { status: 4 } },
      { status: "failed", _count: { status: 1 } },
    ] as never);

    const response = await GET(makeRequest(7));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.sessions.total).toBe(3);
    expect(body.integrationEvents.push).toBe(2);
    expect(body.workflows.total).toBe(5);
  });

  it("returns 500 when downstream dependencies throw", async () => {
    mockedAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
    mockedSessionFindMany.mockRejectedValue(new Error("db error"));

    const response = await GET(makeRequest(7));

    expect(response.status).toBe(500);
  });
});
