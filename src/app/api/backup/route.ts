import { NextRequest, NextResponse } from "next/server"

import { auth } from "@/auth"
import { withErrorHandler } from "@/lib/api-error-handler"
import prisma from "@/lib/db"
import {
  integrationListAccessWhere,
  integrationWriteAccessWhere,
} from "@/lib/integrations/api-helpers"
import { logger } from "@/lib/logger"
import { containsMaskedValue } from "@/lib/security"
import {
  resolveAutomationUserWithTeams,
  type AutomationUserWithTeams,
  workflowListAccessWhere,
  workflowWriteAccessWhere,
} from "@/modules/automation"
import { buildBackupPayload, configForRestore, type BackupPayload } from "@/modules/ops/backup"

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

function writableTeamIdsFor(user: AutomationUserWithTeams): Set<string> {
  return new Set(
    user.teamMemberships
      .filter((membership) => membership.role === "admin" || membership.role === "operator")
      .map((membership) => membership.teamId),
  )
}

function restoredOwnership(user: AutomationUserWithTeams, teamId: string | null, writableTeamIds: Set<string>) {
  if (teamId && writableTeamIds.has(teamId)) {
    return { userId: null, teamId }
  }

  return { userId: user.id, teamId: null }
}

function forbiddenResponse() {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 })
}

async function workflowRestorePermissionError(
  user: AutomationUserWithTeams,
  writableTeamIds: Set<string>,
  workflow: BackupPayload["workflows"][number],
) {
  if (workflow.teamId && !writableTeamIds.has(workflow.teamId)) return forbiddenResponse()

  const accessible = await prisma.workflow.findFirst({
    where: { id: workflow.id, ...workflowWriteAccessWhere(user) },
    select: { id: true },
  })
  if (accessible) return null

  const existing = await prisma.workflow.findUnique({
    where: { id: workflow.id },
    select: { id: true },
  })
  return existing ? forbiddenResponse() : null
}

async function integrationRestorePermissionError(
  user: AutomationUserWithTeams,
  writableTeamIds: Set<string>,
  integration: BackupPayload["integrations"][number],
) {
  if (integration.teamId && !writableTeamIds.has(integration.teamId)) return forbiddenResponse()

  const accessible = await prisma.integration.findFirst({
    where: { id: integration.id, ...integrationWriteAccessWhere(user) },
    select: { id: true },
  })
  if (accessible) return null

  const existing = await prisma.integration.findUnique({
    where: { id: integration.id },
    select: { id: true },
  })
  return existing ? forbiddenResponse() : null
}

async function restorePermissionError(user: AutomationUserWithTeams, payload: BackupPayload) {
  const writableTeamIds = writableTeamIdsFor(user)

  for (const workflow of payload.workflows) {
    const error = await workflowRestorePermissionError(user, writableTeamIds, workflow)
    if (error) return error
  }

  for (const integration of payload.integrations) {
    const error = await integrationRestorePermissionError(user, writableTeamIds, integration)
    if (error) return error
  }
  return null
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

  const permissionError = await restorePermissionError(user, body)
  if (permissionError) return permissionError

  if (body.integrations.some((integration) => containsMaskedValue(integration.config))) {
    logger.warn("Backup restore rejected: payload contains masked secrets")
    return NextResponse.json({ error: "Backup contains masked secrets; re-enter credentials" }, { status: 400 })
  }

  const writableTeamIds = writableTeamIdsFor(user)

  try {
    await prisma.$transaction(async (tx) => {
    for (const workflow of body.workflows) {
      const ownership = restoredOwnership(user, workflow.teamId, writableTeamIds)

      await tx.workflow.upsert({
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
          userId: ownership.userId,
          teamId: ownership.teamId,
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
      const ownership = restoredOwnership(user, integration.teamId, writableTeamIds)

      await tx.integration.upsert({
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
          userId: ownership.userId,
          teamId: ownership.teamId,
        },
      })
    }
    })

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
