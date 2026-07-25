import { NextRequest, NextResponse } from "next/server"

import { auth } from "@/auth"
import { withErrorHandler } from "@/lib/api-error-handler"
import prisma from "@/lib/db"
import { integrationListAccessWhere } from "@/lib/integrations/api-helpers"
import { logger } from "@/lib/logger"
import {
  resolveAutomationUserWithTeams,
  workflowListAccessWhere,
} from "@/modules/automation"
import { buildBackupPayload, configForRestore, type BackupPayload } from "@/modules/ops"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const workflowInclude = {
  steps: {
    orderBy: { order: "asc" as const },
  },
}

async function resolveRequestUser() {
  const session = await auth()
  if (!session?.user?.email) return { user: null, error: "Unauthorized" }

  const user = await resolveAutomationUserWithTeams(session.user.email)
  if (!user) return { user: null, error: "Unauthorized" }

  return { user, error: null }
}

function isBackupPayload(value: unknown): value is BackupPayload {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false
  const candidate = value as Partial<BackupPayload>
  return candidate.version === 1 && Array.isArray(candidate.workflows) && Array.isArray(candidate.integrations)
}

async function GET_HANDLER() {
  const { user, error } = await resolveRequestUser()
  if (error || !user) return NextResponse.json({ error }, { status: 401 })

  const [workflows, integrations] = await Promise.all([
    prisma.workflow.findMany({
      where: workflowListAccessWhere(user),
      include: workflowInclude,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.integration.findMany({
      where: integrationListAccessWhere(user),
      orderBy: { updatedAt: "desc" },
    }),
  ])

  return NextResponse.json(buildBackupPayload({ workflows, integrations }), {
    headers: { "Cache-Control": "private, no-store" },
  })
}

async function POST_HANDLER(request: NextRequest) {
  const { user, error } = await resolveRequestUser()
  if (error || !user) return NextResponse.json({ error }, { status: 401 })

  const body = (await request.json().catch(() => null)) as unknown
  if (!isBackupPayload(body)) {
    return NextResponse.json({ error: "Invalid backup payload" }, { status: 400 })
  }

  try {
    for (const workflow of body.workflows) {
      await prisma.workflow.upsert({
        where: { id: workflow.id },
        update: {
          name: workflow.name,
          description: workflow.description,
          isActive: workflow.isActive,
          steps: {
            deleteMany: {},
            create: workflow.steps.map((step, index) => ({
              id: step.id,
              type: step.type,
              name: step.name,
              config: JSON.stringify(step.config ?? {}),
              order: step.order ?? index,
              nextStepId: step.nextStepId,
              conditionTrueStepId: step.conditionTrueStepId,
              conditionFalseStepId: step.conditionFalseStepId,
            })),
          },
        },
        create: {
          id: workflow.id,
          name: workflow.name,
          description: workflow.description,
          isActive: workflow.isActive,
          userId: user.id,
          teamId: workflow.teamId,
          steps: {
            create: workflow.steps.map((step, index) => ({
              id: step.id,
              type: step.type,
              name: step.name,
              config: JSON.stringify(step.config ?? {}),
              order: step.order ?? index,
              nextStepId: step.nextStepId,
              conditionTrueStepId: step.conditionTrueStepId,
              conditionFalseStepId: step.conditionFalseStepId,
            })),
          },
        },
      })
    }

    for (const integration of body.integrations) {
      await prisma.integration.upsert({
        where: { id: integration.id },
        update: {
          type: integration.type,
          name: integration.name,
          config: configForRestore(integration.config),
          isActive: integration.isActive,
          lastSyncAt: integration.lastSyncAt ? new Date(integration.lastSyncAt) : null,
        },
        create: {
          id: integration.id,
          type: integration.type,
          name: integration.name,
          config: configForRestore(integration.config),
          isActive: integration.isActive,
          lastSyncAt: integration.lastSyncAt ? new Date(integration.lastSyncAt) : null,
          userId: user.id,
          teamId: integration.teamId,
        },
      })
    }

    return NextResponse.json(
      { ok: true, restored: { workflows: body.workflows.length, integrations: body.integrations.length } },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  } catch (caught) {
    logger.error({ err: caught }, "Backup restore failed")
    return NextResponse.json({ error: "Backup restore failed" }, { status: 500 })
  }
}

export const GET = withErrorHandler(GET_HANDLER)
export const POST = withErrorHandler(POST_HANDLER)
