import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";

import prisma from "@/lib/db";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import { AutomationWorkflowUpdateRequestSchema } from "@/modules/contracts/automation";
import {
  automationErrorResponse,
  buildWorkflowStepCreateData,
  canReadWorkflow,
  resolveWorkflowOwnershipError,
  serializeWorkflow,
  workflowInclude,
  workflowWriteAccessWhere,
  resolveRequestUser,
} from "@/modules/automation";

interface RouteParams {
  params: Promise<{ id: string }>;
}

async function GET_HANDLER(_request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await resolveRequestUser();
    if (error) return error;

    const { id } = await params;
    const workflow = await prisma.workflow.findUnique({
      where: { id },
      include: workflowInclude,
    });

    if (!workflow) {
      return automationErrorResponse("Workflow not found", 404);
    }

    if (!canReadWorkflow(workflow, user)) {
      return automationErrorResponse("Forbidden", 403);
    }

    return NextResponse.json(
      { workflow: serializeWorkflow(workflow) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch automation workflow");
    return automationErrorResponse("Failed to fetch workflow", 500);
  }
}

async function PATCH_HANDLER(request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await resolveRequestUser();
    if (error) return error;

    const [{ id }, body] = await Promise.all([
      params,
      request.json().catch(() => null),
    ]);
    const validation = AutomationWorkflowUpdateRequestSchema.safeParse(body);
    if (!validation.success) {
      return automationErrorResponse("Invalid workflow payload", 400);
    }

    const existing = await prisma.workflow.findFirst({
      where: { id, ...workflowWriteAccessWhere(user) },
      select: { id: true },
    });
    if (!existing) return resolveWorkflowOwnershipError(id);

    const updateData: Prisma.WorkflowUpdateInput = {};
    if (validation.data.name !== undefined) updateData.name = validation.data.name;
    if (validation.data.description !== undefined) {
      updateData.description = validation.data.description;
    }
    if (validation.data.isActive !== undefined) updateData.isActive = validation.data.isActive;
    if (validation.data.steps !== undefined) {
      updateData.steps = {
        deleteMany: {},
        create: validation.data.steps.map((step, index) =>
          buildWorkflowStepCreateData(step, index),
        ),
      };
    }

    const workflow = await prisma.workflow.update({
      where: { id },
      data: updateData,
      include: workflowInclude,
    });

    return NextResponse.json(
      { workflow: serializeWorkflow(workflow) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to update automation workflow");
    return automationErrorResponse("Failed to update workflow", 500);
  }
}

async function DELETE_HANDLER(_request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await resolveRequestUser();
    if (error) return error;

    const { id } = await params;
    const deleteResult = await prisma.workflow.deleteMany({
      where: { id, ...workflowWriteAccessWhere(user) },
    });

    if (deleteResult.count === 0) return resolveWorkflowOwnershipError(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error({ err: error }, "Failed to delete automation workflow");
    return automationErrorResponse("Failed to delete workflow", 500);
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const PATCH = withErrorHandler(PATCH_HANDLER);

export const DELETE = withErrorHandler(DELETE_HANDLER);
