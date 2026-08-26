import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/api-error-handler";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { applyRunApproval } from "@/lib/workflow-engine/approval";
import { executeWorkflowRun } from "@/lib/workflow-engine/run-workflow";
import type { WorkflowContext } from "@/lib/workflow-engine/types";
import { AutomationRunApproveRequestSchema } from "@/modules/contracts/automation";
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

function dispatchWorkflowRun(runId: string): void {
  void executeWorkflowRun(runId).catch((error) => {
    logger.error({ err: error, runId }, "Failed to resume automation workflow run after approval");
  });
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

  return { user, error: null, email: session.user.email };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asWorkflowContext(raw: string | null): WorkflowContext {
  const parsed = parseJsonObject(raw);
  const pending = asRecord(parsed.pendingApproval);
  return {
    variables: asRecord(parsed.variables),
    sessions: asRecord(parsed.sessions) as WorkflowContext["sessions"],
    outputs: asRecord(parsed.outputs),
    errors: Array.isArray(parsed.errors)
      ? parsed.errors.filter((item): item is string => typeof item === "string")
      : [],
    approvals: Object.keys(asRecord(parsed.approvals)).length
      ? (asRecord(parsed.approvals) as WorkflowContext["approvals"])
      : undefined,
    pendingApproval:
      typeof pending.stepId === "string" && typeof pending.message === "string"
        ? {
            stepId: pending.stepId,
            message: pending.message,
            requestedAt:
              typeof pending.requestedAt === "string"
                ? pending.requestedAt
                : new Date(0).toISOString(),
          }
        : undefined,
  };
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
    if (!workflow) {
      const existing = await prisma.workflow.findUnique({ where: { id }, select: { id: true } });
      if (!existing) return automationErrorResponse("Workflow not found", 404);
      return automationErrorResponse("Forbidden", 403);
    }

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

    const context = asWorkflowContext(existingRun.context);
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

    dispatchWorkflowRun(run.id);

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
