import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import prisma from "@/lib/db";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import { AutomationRunCancelRequestSchema } from "@/modules/contracts/automation";
import {
  automationErrorResponse,
  resolveAutomationUserWithTeams,
  serializeWorkflowRun,
  workflowWriteAccessWhere,
} from "@/modules/automation";

interface RouteParams {
  params: Promise<{ id: string; runId: string }>;
}

const terminalStatuses = new Set(["completed", "failed", "cancelled"]);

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

async function POST_HANDLER(request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await resolveRequestUser();
    if (error) return error;

    const [{ id, runId }, body] = await Promise.all([
      params,
      request.json().catch(() => ({})),
    ]);
    const validation = AutomationRunCancelRequestSchema.safeParse(body ?? {});
    if (!validation.success) {
      return automationErrorResponse("Invalid workflow run cancellation payload", 400);
    }

    const workflow = await prisma.workflow.findFirst({
      where: { id, ...workflowWriteAccessWhere(user) },
      select: { id: true },
    });
    if (!workflow) return resolveWorkflowOwnershipError(id);

    const existingRun = await prisma.workflowRun.findFirst({
      where: { id: runId, workflowId: id },
      select: { id: true, status: true },
    });
    if (!existingRun) {
      return automationErrorResponse("Workflow run not found", 404);
    }

    if (terminalStatuses.has(existingRun.status)) {
      return automationErrorResponse("Workflow run is already terminal", 409);
    }

    const run = await prisma.workflowRun.update({
      where: { id: runId },
      data: {
        status: "cancelled",
        completedAt: new Date(),
        error: validation.data.reason ?? "Cancelled by operator",
      },
      include: { workflow: { select: { id: true, name: true } } },
    });

    return NextResponse.json(
      { run: serializeWorkflowRun(run) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to cancel automation workflow run");
    return automationErrorResponse("Failed to cancel workflow run", 500);
  }
}

export const POST = withErrorHandler(POST_HANDLER);
