import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest, NextResponse } from "next/server"

vi.mock("@/lib/db", () => ({
  default: {
    $transaction: vi.fn(),
    workflow: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), upsert: vi.fn() },
    integration: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), upsert: vi.fn() },
  },
}))
vi.mock("@/modules/automation", () => ({
  resolveRequestUser: vi.fn(),
  workflowInclude: { steps: { orderBy: { order: "asc" } } },
  workflowListAccessWhere: vi.fn(() => ({})),
  workflowWriteAccessWhere: vi.fn(() => ({})),
  buildWorkflowStepCreateData: vi.fn(
    (
      step: {
        id?: string
        type: string
        name?: string | null
        config?: Record<string, unknown>
        order?: number
        nextStepId?: string | null
        conditionTrueStepId?: string | null
        conditionFalseStepId?: string | null
        parallelGroupId?: string | null
        waitForAll?: boolean
      },
      index: number,
    ) => ({
      id: step.id,
      type: step.type,
      name: step.name ?? null,
      config: JSON.stringify(step.config ?? {}),
      order: step.order ?? index,
      nextStepId: step.nextStepId ?? null,
      conditionTrueStepId: step.conditionTrueStepId ?? null,
      conditionFalseStepId: step.conditionFalseStepId ?? null,
      parallelGroupId: step.parallelGroupId ?? null,
      waitForAll: step.waitForAll ?? false,
    }),
  ),
}))
vi.mock("@/lib/integrations/api-helpers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/integrations/api-helpers")>()
  return { ...actual, integrationListAccessWhere: vi.fn(() => ({})) }
})

import prisma from "@/lib/db"
import { resolveRequestUser } from "@/modules/automation"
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
    vi.mocked(resolveRequestUser).mockResolvedValue({
      user,
      error: null,
      email: user.email,
    } as never)
  })

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(resolveRequestUser).mockResolvedValueOnce({
      user: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      email: null,
    } as never)

    const res = await POST(postRequest({ version: 1, workflows: [], integrations: [] }))
    expect(res.status).toBe(401)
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

  it("restores parallel workflow fields and legacy defaults through the shared step mapper", async () => {
    vi.mocked(prisma.workflow.findFirst).mockResolvedValue({ id: "workflow-1" } as never)
    const txWorkflowUpsert = vi.fn()
    vi.mocked(prisma.$transaction).mockImplementation(async (callback: never) =>
      (callback as unknown as (tx: unknown) => Promise<void>)({
        workflow: { upsert: txWorkflowUpsert },
        integration: { upsert: vi.fn() },
      }),
    )

    const res = await POST(
      postRequest({
        version: 1,
        workflows: [
          {
            id: "workflow-1",
            name: "Parallel flow",
            description: null,
            isActive: true,
            userId: null,
            teamId: null,
            steps: [
              {
                id: "step-1",
                type: "create_session",
                name: "Create",
                config: { prompt: "Fix" },
                order: 0,
                nextStepId: null,
                conditionTrueStepId: null,
                conditionFalseStepId: null,
                parallelGroupId: "group-1",
                waitForAll: true,
              },
              {
                id: "step-2",
                type: "notify",
                name: null,
                config: null,
                nextStepId: null,
                conditionTrueStepId: null,
                conditionFalseStepId: null,
              },
            ],
          },
        ],
        integrations: [],
      }),
    )

    expect(res.status).toBe(200)
    expect(txWorkflowUpsert).toHaveBeenCalledTimes(1)
    const upsertArg = txWorkflowUpsert.mock.calls[0][0]
    const restoredSteps = upsertArg.update.steps.create
    expect(restoredSteps[0]).toMatchObject({
      id: "step-1",
      config: "{\"prompt\":\"Fix\"}",
      order: 0,
      parallelGroupId: "group-1",
      waitForAll: true,
    })
    expect(restoredSteps[1]).toMatchObject({
      id: "step-2",
      name: null,
      config: "{}",
      order: 1,
      parallelGroupId: null,
      waitForAll: false,
    })
  })
})
