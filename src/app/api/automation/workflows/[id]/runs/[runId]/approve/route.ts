import { NextRequest, NextResponse } from "next/server";

import { withErrorHandler } from "@/lib/api-error-handler";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { applyRunApproval } from "@/lib/workflow-engine/approval";
import { parseWorkflowContext } from "@/lib/workflow-engine/context-parser";
import { dispatchWorkflowRun } from "@/lib/workflow-engine/dispatch";
import { AutomationRunApproveRequestSchema } from "@/modules/contracts/automation";
import {
  automationErrorResponse,
  resolveRequestUser,
  resolveWorkflowOwnershipError,
  serializeWorkflowRun,
  workflowWriteAccessWhere,
} from "@/modules/automation";

interface RouteParams {
  params: Promise<{ id: string; runId: string }>;
}

async function POST_HANDLER(request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error, email } = await resolveRequestUser();
    if (error || !user || !email) return error ?? automationErrorResponse("Unauthorized", 401);

    const [{ id, runId }, body] = await Promise.all([
      params,
      request.json().catch(() => ({})),
    ]);
    const validation = AutomationRunApproveRequestSchema.safeParse(body ?? {});
    if (!validation.success) {
      return automationErrorResponse("Invalid workflow run approval payload", 400);
    }

    const workflow = await prisma.workflow.findFirst({
      where: { id, ...workflowWriteAccessWhere(user) },
      select: { id: true },
    });
    if (!workflow) return resolveWorkflowOwnershipError(id);

    const existingRun = await prisma.workflowRun.findFirst({
      where: { id: runId, workflowId: id },
      select: {
        id: true,
        status: true,
        context: true,
        steps: {
          where: { status: "waiting_approval" },
          orderBy: { startedAt: "desc" },
          take: 1,
          select: { id: true, stepId: true },
        },
      },
    });
    if (!existingRun) return automationErrorResponse("Workflow run not found", 404);

    if (existingRun.status !== "paused") {
      return automationErrorResponse("Workflow run is not waiting for approval", 409);
    }

    const context = parseWorkflowContext(existingRun.context);
    const waitingStep = existingRun.steps[0];
    const stepId = context.pendingApproval?.stepId ?? waitingStep?.stepId;
    if (!stepId) {
      return automationErrorResponse("No pending approval gate found on this run", 409);
    }

    const decision = applyRunApproval({
      context,
      stepId,
      decision: validation.data.decision,
      approvedBy: email,
      note: validation.data.note,
    });

    if (waitingStep) {
      await prisma.stepExecution.update({
        where: { id: waitingStep.id },
        data: {
          status: decision.status === "pending" ? "success" : "failed",
          completedAt: new Date(),
          output: JSON.stringify(decision.output),
          error: decision.error,
        },
      });
    }

    if (decision.status === "failed") {
      const run = await prisma.workflowRun.update({
        where: { id: runId },
        data: {
          status: "failed",
          completedAt: new Date(),
          error: decision.error,
          context: JSON.stringify(decision.context),
        },
        include: { workflow: { select: { id: true, name: true } } },
      });

      return NextResponse.json(
        { run: serializeWorkflowRun(run) },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const run = await prisma.workflowRun.update({
      where: { id: runId },
      data: {
        status: "pending",
        completedAt: null,
        error: null,
        context: JSON.stringify(decision.context),
      },
      include: { workflow: { select: { id: true, name: true } } },
    });

    dispatchWorkflowRun(
      run.id,
      "Failed to resume automation workflow run after approval",
    );

    return NextResponse.json(
      { run: serializeWorkflowRun(run) },
      { status: 202, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to approve automation workflow run");
    return automationErrorResponse("Failed to approve workflow run", 500);
  }
}

export const POST = withErrorHandler(POST_HANDLER);
