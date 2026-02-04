// Approve an approval request
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { resumeWorkflowRun } from "@/lib/workflow-engine";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// POST /api/approvals/[id]/approve
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await auth();

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get approval request
    const approval = await prisma.approvalRequest.findUnique({
      where: { id },
    });

    if (!approval) {
      return NextResponse.json(
        { error: "Approval request not found" },
        { status: 404 }
      );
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
          // Use a system user ID if no session
          userId: session?.user?.email
            ? (await prisma.user.findUnique({ where: { email: session.user.email } }))?.id || "system"
            : "system",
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
      },
    });

    if (approval.workflowRunId) {
      try {
        await resumeWorkflowRun(approval.workflowRunId);
      } catch (resumeError) {
        console.error("Failed to resume workflow run:", resumeError);
      }
    }

    return NextResponse.json({
      success: true,
      approval: updatedApproval,
    });
  } catch (error) {
    console.error("Failed to approve request:", error);
    return NextResponse.json(
      { error: "Failed to approve request" },
      { status: 500 }
    );
  }
}
