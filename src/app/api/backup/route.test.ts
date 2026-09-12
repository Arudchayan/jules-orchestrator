import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("@/lib/db", () => ({
  default: {
    workflow: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), upsert: vi.fn() },
    integration: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), upsert: vi.fn() },
  },
}))
vi.mock("@/modules/automation", () => ({
  resolveAutomationUserWithTeams: vi.fn(),
  workflowListAccessWhere: vi.fn(() => ({})),
  workflowWriteAccessWhere: vi.fn(() => ({})),
}))
vi.mock("@/lib/integrations/api-helpers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/integrations/api-helpers")>()
  return { ...actual, integrationListAccessWhere: vi.fn(() => ({})) }
})

import { auth } from "@/auth"
import prisma from "@/lib/db"
import { resolveAutomationUserWithTeams } from "@/modules/automation"
import { POST } from "./route"

const user = { id: "user-1", email: "user@example.com", teamMemberships: [] as { teamId: string; role: string }[] }

function postRequest(body: unknown) {
  return new NextRequest("http://localhost/api/backup", {
    method: "POST",
    body: JSON.stringify(body),
  })
}

describe("POST /api/backup masked oracle order", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(auth).mockResolvedValue({ user: { email: user.email } } as never)
    vi.mocked(resolveAutomationUserWithTeams).mockResolvedValue(user as never)
  })

  it("returns 403 (authz) before 400 (masked) when payload is both forbidden and masked", async () => {
    // Integration targets a team the user cannot write to, and contains a masked secret.
    // Authz must win so the masked check cannot be used as an oracle.
    vi.mocked(prisma.integration.findFirst).mockResolvedValue(null)
    vi.mocked(prisma.integration.findUnique).mockResolvedValue({ id: "int-forbidden" } as never)

    const res = await POST(
      postRequest({
        version: 1,
        workflows: [],
        integrations: [
          {
            id: "int-forbidden",
            type: "slack",
            name: "Other team",
            config: { apiKey: "••••••••" },
            isActive: true,
            lastSyncAt: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            userId: null,
            teamId: "team-2",
          },
        ],
      }),
    )
    expect(res.status).toBe(403)
  })

  it("returns 400 for masked payload when authz passes", async () => {
    vi.mocked(prisma.integration.findFirst).mockResolvedValue({ id: "int-own" } as never)

    const res = await POST(
      postRequest({
        version: 1,
        workflows: [],
        integrations: [
          {
            id: "int-own",
            type: "slack",
            name: "Own",
            config: { apiKey: "••••••••" },
            isActive: true,
            lastSyncAt: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            userId: "user-1",
            teamId: null,
          },
        ],
      }),
    )
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.error).toMatch(/masked/i)
  })
})
