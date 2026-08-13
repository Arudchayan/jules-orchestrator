import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/auth";
import prisma from "@/lib/db";
import { GET } from "./route";

const envMock = {
  NODE_ENV: "test" as const,
  E2E_BYPASS_AUTH: undefined as string | undefined,
};

vi.mock("@/env", () => ({
  get env() {
    return envMock;
  },
}));

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  default: {
    user: { findUnique: vi.fn() },
  },
}));

describe("GET /api/audit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    envMock.E2E_BYPASS_AUTH = undefined;
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth).mockResolvedValue(null);
    const response = await GET();
    expect(response.status).toBe(401);
  });

  it("returns empty audit records in E2E bypass mode without touching the database", async () => {
    envMock.E2E_BYPASS_AUTH = "true";
    vi.mocked(auth).mockResolvedValue({
      user: { id: "e2e-bypass-user", email: "e2e@jules.local", name: "Local Operator", image: null },
    });

    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.activityLogs).toEqual([]);
    expect(body.workflowRuns).toEqual([]);
    expect(body.webhookInvocations).toEqual([]);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });
});
