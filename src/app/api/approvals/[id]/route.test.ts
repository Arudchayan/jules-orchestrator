import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";
import prisma from "@/lib/db";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  default: {
    approvalRequest: {
      findUnique: vi.fn(),
    },
  },
}));

import { auth } from "@/auth";

const mockedAuth = vi.mocked(auth);
const mockedFindUnique = vi.mocked(prisma.approvalRequest.findUnique);
const TEST_ORIGIN = ["http", "localhost"].join("://");

function makeRequest(id: string) {
  return new NextRequest(new URL(`/api/approvals/${id}`, TEST_ORIGIN));
}

describe("Approvals [id] route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when not authenticated", async () => {
    mockedAuth.mockResolvedValue(null);
    const req = makeRequest("apr-1");

    const response = await GET(req, { params: Promise.resolve({ id: "apr-1" }) });

    expect(response.status).toBe(401);
  });

  it("returns 404 when approval is missing", async () => {
    mockedAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
    mockedFindUnique.mockResolvedValue(null);
    const req = makeRequest("apr-404");

    const response = await GET(req, { params: Promise.resolve({ id: "apr-404" }) });

    expect(response.status).toBe(404);
  });

  it("returns approval payload when found", async () => {
    mockedAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
    mockedFindUnique.mockResolvedValue({
      id: "apr-1",
      status: "pending",
      workflowRun: { id: "run-1", workflowId: "wf-1", status: "pending" },
      actions: [],
    } as never);
    const req = makeRequest("apr-1");

    const response = await GET(req, { params: Promise.resolve({ id: "apr-1" }) });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.approval.id).toBe("apr-1");
    expect(mockedFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "apr-1" },
      })
    );
  });
});
