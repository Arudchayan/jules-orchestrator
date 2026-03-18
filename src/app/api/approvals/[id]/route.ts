// Approval management API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";


interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/approvals/[id] - Get approval details
async function GET_HANDLER(_request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const approval = await prisma.approvalRequest.findUnique({
      where: { id },
      include: {
        actions: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        workflowRun: {
          select: {
            id: true,
            workflowId: true,
            status: true,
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

    return NextResponse.json({ approval });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch approval:");
    return NextResponse.json(
      { error: "Failed to fetch approval" },
      { status: 500 }
    );
  }
}

export const GET = withErrorHandler(GET_HANDLER);
