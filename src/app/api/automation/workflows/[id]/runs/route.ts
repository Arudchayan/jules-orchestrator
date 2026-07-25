import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import prisma from "@/lib/db";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import { executeWorkflowRun } from "@/lib/workflow-engine/run-workflow";
import { AutomationRunCreateRequestSchema } from "@/modules/contracts/automation";
import {
  automationErrorResponse,
  buildWorkflowRunTriggerData,
  canReadWorkflow,
  resolveAutomationUserWithTeams,
  serializeWorkflowRun,
  workflowWriteAccessWhere,
} from "@/modules/automation";

interface RouteParams {
  params: Promise<{ id: string }>;
}

async function resolveRequestUser() {
  const session = await auth();
  if (!session?.user?.email) {
    return { user: null, error: automationErrorResponse("Unauthorized", 401) };
  }

  const user = await resolveAutomationUserWithTeams(session.user.email);
  if (!user) {
    return { user: null, error: automationErrorResponse("Unauthorized", 401) };
  }

  return { user, error: null };
}

async function resolveWorkflowOwnershipError(id: string) {
  const existing = await prisma.workflow.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return automationErrorResponse("Workflow not found", 404);
  return automationErrorResponse("Forbidden", 403);
}

function dispatchWorkflowRun(runId: string): void {
  void executeWorkflowRun(runId).catch((error) => {
    logger.error({ err: error, runId }, "Failed to execute automation workflow run");
  });
}

async function GET_HANDLER(_request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await resolveRequestUser();
    if (error) return error;

    const { id } = await params;
    const workflow = await prisma.workflow.findUnique({
      where: { id },
      select: { id: true, userId: true, teamId: true },
    });

    if (!workflow) {
      return automationErrorResponse("Workflow not found", 404);
    }

    if (!canReadWorkflow(workflow, user)) {
      return automationErrorResponse("Forbidden", 403);
    }

    const runs = await prisma.workflowRun.findMany({
      where: { workflowId: id },
      include: { workflow: { select: { id: true, name: true } } },
      orderBy: { startedAt: "desc" },
      take: 50,
    });

    return NextResponse.json(
      { runs: runs.map(serializeWorkflowRun) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch automation workflow runs");
    return automationErrorResponse("Failed to fetch workflow runs", 500);
  }
}

async function POST_HANDLER(request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await resolveRequestUser();
    if (error) return error;

    const [{ id }, body] = await Promise.all([
      params,
      request.json().catch(() => ({})),
    ]);
    const validation = AutomationRunCreateRequestSchema.safeParse(body ?? {});
    if (!validation.success) {
      return automationErrorResponse("Invalid workflow run payload", 400);
    }

    const workflow = await prisma.workflow.findFirst({
      where: { id, isActive: true, ...workflowWriteAccessWhere(user) },
      select: { id: true, name: true },
    });
    if (!workflow) return resolveWorkflowOwnershipError(id);

    const idempotencyKey =
      validation.data.idempotencyKey ?? request.headers.get("Idempotency-Key")?.trim() ?? undefined;
    const triggerData = buildWorkflowRunTriggerData({
      payload: validation.data.payload,
      idempotencyKey,
    });
    const triggerDataJson = JSON.stringify(triggerData);

    if (idempotencyKey) {
      const existingRun = await prisma.workflowRun.findFirst({
        where: {
          workflowId: workflow.id,
          triggeredBy: validation.data.trigger,
          triggerData: triggerDataJson,
        },
        include: { workflow: { select: { id: true, name: true } } },
        orderBy: { startedAt: "desc" },
      });
      if (existingRun) {
        return NextResponse.json(
          { run: serializeWorkflowRun(existingRun), idempotent: true },
          { status: 200, headers: { "Cache-Control": "private, no-store" } },
        );
      }
    }

    const context = {
      variables: {
        workflowId: workflow.id,
        workflowName: workflow.name,
        ...validation.data.payload,
      },
      sessions: {},
      outputs: {},
      errors: [],
      telemetry: {
        triggerFingerprint: triggerData.triggerFingerprint,
      },
    };

    const run = await prisma.workflowRun.create({
      data: {
        workflowId: workflow.id,
        status: "pending",
        context: JSON.stringify(context),
        triggeredBy: validation.data.trigger,
        triggerData: triggerDataJson,
      },
      include: { workflow: { select: { id: true, name: true } } },
    });

    dispatchWorkflowRun(run.id);

    return NextResponse.json(
      { run: serializeWorkflowRun(run) },
      { status: 202, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to start automation workflow run");
    return automationErrorResponse("Failed to start workflow run", 500);
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const POST = withErrorHandler(POST_HANDLER);
