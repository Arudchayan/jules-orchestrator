import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/api-error-handler";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { executeWorkflowRun } from "@/lib/workflow-engine/run-workflow";
import {
  automationErrorResponse,
  parseJsonObject,
  resolveAutomationUserWithTeams,
  serializeWorkflowRun,
  workflowWriteAccessWhere,
} from "@/modules/automation";

interface RouteParams {
  params: Promise<{ id: string; runId: string }>;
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

function dispatchWorkflowRun(runId: string): void {
  void executeWorkflowRun(runId).catch((error) => {
    logger.error({ err: error, runId }, "Failed to execute retried automation workflow run");
  });
}

async function POST_HANDLER(_request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await resolveRequestUser();
    if (error) return error;

    const { id, runId } = await params;
    const workflow = await prisma.workflow.findFirst({
      where: { id, ...workflowWriteAccessWhere(user) },
      select: { id: true, name: true },
    });
    if (!workflow) return automationErrorResponse("Workflow not found", 404);

    const existingRun = await prisma.workflowRun.findFirst({
      where: { id: runId, workflowId: id },
      select: { triggeredBy: true, triggerData: true, context: true },
    });
    if (!existingRun) return automationErrorResponse("Workflow run not found", 404);

    const context = parseJsonObject(existingRun.context);
    const retryContext = {
      ...context,
      retryOfRunId: runId,
      retriedAt: new Date().toISOString(),
    };
    const run = await prisma.workflowRun.create({
      data: {
        workflowId: workflow.id,
        status: "pending",
        context: JSON.stringify(retryContext),
        triggeredBy: existingRun.triggeredBy ?? "manual",
        triggerData: existingRun.triggerData,
      },
      include: { workflow: { select: { id: true, name: true } } },
    });

    dispatchWorkflowRun(run.id);

    return NextResponse.json(
      { run: serializeWorkflowRun(run) },
      { status: 202, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to retry automation workflow run");
    return automationErrorResponse("Failed to retry workflow run", 500);
  }
}

export const POST = withErrorHandler(POST_HANDLER);
