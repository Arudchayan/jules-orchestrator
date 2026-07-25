import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/api-error-handler";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import {
  automationErrorResponse,
  canReadWorkflow,
  parseJsonObject,
  resolveAutomationUserWithTeams,
  type WorkflowStepRow,
} from "@/modules/automation";
import { validateWorkflowGraph } from "@/modules/automation/workflow-graph-validator";
import { AutomationDryRunRequestSchema } from "@/modules/contracts/automation";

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

function rowToStep(step: WorkflowStepRow) {
  return {
    id: step.id,
    type: step.type,
    name: step.name,
    config: parseJsonObject(step.config),
    order: step.order,
    nextStepId: step.nextStepId,
    conditionTrueStepId: step.conditionTrueStepId,
    conditionFalseStepId: step.conditionFalseStepId,
  };
}

async function POST_HANDLER(request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await resolveRequestUser();
    if (error) return error;

    const [{ id }, body] = await Promise.all([
      params,
      request.json().catch(() => ({})),
    ]);
    const validation = AutomationDryRunRequestSchema.safeParse(body ?? {});
    if (!validation.success) {
      return automationErrorResponse("Invalid workflow dry-run payload", 400);
    }

    const workflow = await prisma.workflow.findUnique({
      where: { id },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    if (!workflow) return automationErrorResponse("Workflow not found", 404);
    if (!canReadWorkflow(workflow, user)) return automationErrorResponse("Forbidden", 403);

    const steps = workflow.steps.map(rowToStep);
    const result = validateWorkflowGraph(steps);

    return NextResponse.json(
      {
        dryRun: {
          valid: result.valid,
          errors: result.errors,
          stepCount: steps.length,
          payload: validation.data.payload,
        },
      },
      {
        status: result.valid ? 200 : 422,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to dry-run automation workflow");
    return automationErrorResponse("Failed to dry-run workflow", 500);
  }
}

export const POST = withErrorHandler(POST_HANDLER);
