// Approve an approval request
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import { approvalEvents } from "@/lib/events";


interface RouteParams {
  params: Promise<{ id: string }>;
}

// POST /api/approvals/[id]/approve
async function POST_HANDLER(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await auth();

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get user with team memberships for authorization
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { teamMemberships: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get approval request with context
    const approval = await prisma.approvalRequest.findUnique({
      where: { id },
      include: {
        workflowRun: {
          include: {
            workflow: true,
          },
        },
      },
    });

    if (!approval) {
      return NextResponse.json(
        { error: "Approval request not found" },
        { status: 404 }
      );
    }

    // Security: Check authorization
    // If the approval is linked to a workflow run, verify ownership or team membership
    if (approval.workflowRun) {
      const workflow = approval.workflowRun.workflow;
      const isOwner = workflow.userId === user.id;
      const isTeamMember = workflow.teamId && user.teamMemberships.some(m => m.teamId === workflow.teamId);

      if (!isOwner && !isTeamMember) {
        logger.warn(`Unauthorized approval attempt by user ${user.id} for workflow ${workflow.id}`);
        return NextResponse.json(
          { error: "Forbidden" },
          { status: 403 }
        );
      }
    }

    if (approval.status !== "pending") {
      return NextResponse.json(
        { error: `Approval already ${approval.status}` },
        { status: 400 }
      );
    }

    // Check if expired
    if (approval.expiresAt && new Date(approval.expiresAt) < new Date()) {
      await prisma.approvalRequest.update({
        where: { id },
        data: { status: "expired", resolvedAt: new Date() },
      });
      return NextResponse.json(
        { error: "Approval request has expired" },
        { status: 400 }
      );
    }

    // Get optional comment from body
    let comment: string | undefined;
    try {
      const body = await request.json();
      comment = body.comment;
    } catch {
      // No body or invalid JSON
    }

    // Update approval and create action
    const [updatedApproval] = await prisma.$transaction([
      prisma.approvalRequest.update({
        where: { id },
        data: {
          status: "approved",
          resolvedAt: new Date(),
        },
      }),
      prisma.approvalAction.create({
        data: {
          requestId: id,
          action: "approved",
          comment,
          userId: user.id,
        },
      }),
    ]);

    // Log activity
    await prisma.activityLog.create({
      data: {
        type: "approval",
        action: "approved",
        entityType: "approval_request",
        entityId: id,
        metadata: JSON.stringify({
          approvalType: approval.type,
          title: approval.title,
        }),
        userId: user.id,
      },
    });

    // Notify workflow engine
    approvalEvents.emit(`approval:${id}`, {
      status: "approved",
      userId: user.id,
    });

    return NextResponse.json({
      success: true,
      approval: updatedApproval,
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to approve request:");
    return NextResponse.json(
      { error: "Failed to approve request" },
      { status: 500 }
    );
  }
}

export const POST = withErrorHandler(POST_HANDLER);
