import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import prisma from "@/lib/db";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import {
  AutomationWorkflowCreateRequestSchema,
  type AutomationWorkflowCreateRequestContract,
} from "@/modules/contracts/automation";
import {
  automationErrorResponse,
  buildWorkflowStepCreateData,
  resolveAutomationUserWithTeams,
  serializeWorkflow,
  workflowListAccessWhere,
} from "@/modules/automation";

const workflowInclude = {
  steps: {
    orderBy: { order: "asc" as const },
  },
};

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

function workflowCreateData(
  data: AutomationWorkflowCreateRequestContract,
  userId: string,
) {
  return {
    name: data.name,
    description: data.description ?? null,
    isActive: data.isActive,
    user: { connect: { id: userId } },
    steps: {
      create: data.steps.map((step, index) => buildWorkflowStepCreateData(step, index)),
    },
  };
}

async function GET_HANDLER() {
  try {
    const { user, error } = await resolveRequestUser();
    if (error) return error;

    const workflows = await prisma.workflow.findMany({
      where: workflowListAccessWhere(user),
      include: workflowInclude,
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json(
      { workflows: workflows.map(serializeWorkflow) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch automation workflows");
    return automationErrorResponse("Failed to fetch workflows", 500);
  }
}

async function POST_HANDLER(request: NextRequest) {
  try {
    const { user, error } = await resolveRequestUser();
    if (error) return error;

    const body = await request.json().catch(() => null);
    const validation = AutomationWorkflowCreateRequestSchema.safeParse(body);
    if (!validation.success) {
      return automationErrorResponse("Invalid workflow payload", 400);
    }

    const workflow = await prisma.workflow.create({
      data: workflowCreateData(validation.data, user.id),
      include: workflowInclude,
    });

    return NextResponse.json(
      { workflow: serializeWorkflow(workflow) },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to create automation workflow");
    return automationErrorResponse("Failed to create workflow", 500);
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const POST = withErrorHandler(POST_HANDLER);
