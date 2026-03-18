// Individual webhook management
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generateWebhookSecret } from "@/lib/integrations/utils";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";


interface RouteParams {
  params: Promise<{ id: string }>;
}

// Helper to get authenticated user ID
async function getUserId() {
  const session = await auth();
  if (!session || !session.user?.email) return null;

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });

  return user?.id;
}

// GET /api/webhooks/[id] - Get webhook details
async function GET_HANDLER(_request: NextRequest, { params }: RouteParams) {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    
    // Find webhook owned by user
    const webhook = await prisma.webhook.findFirst({
      where: {
        id,
        userId, // Enforce ownership
      },
      include: {
        workflow: {
          select: {
            id: true,
            name: true,
          },
        },
        invocations: {
          take: 20,
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!webhook) {
      return NextResponse.json(
        { error: "Webhook not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      webhook: {
        ...webhook,
        secret: webhook.secret.slice(0, 8) + "..." + webhook.secret.slice(-4),
      },
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch webhook:");
    return NextResponse.json(
      { error: "Failed to fetch webhook" },
      { status: 500 }
    );
  }
}

// PATCH /api/webhooks/[id] - Update webhook
async function PATCH_HANDLER(request: NextRequest, { params }: RouteParams) {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const { name, workflowId, isActive, regenerateSecret } = body;

    // Verify ownership first
    const existing = await prisma.webhook.findFirst({
      where: { id, userId },
      select: { id: true, secret: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Webhook not found" },
        { status: 404 }
      );
    }

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (workflowId !== undefined) updateData.workflowId = workflowId || null;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (regenerateSecret) updateData.secret = generateWebhookSecret();

    const webhook = await prisma.webhook.update({
      where: { id },
      data: updateData,
      include: {
        workflow: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json({
      webhook: {
        ...webhook,
        // Return new secret if regenerated
        secret: regenerateSecret
          ? webhook.secret
          : webhook.secret.slice(0, 8) + "..." + webhook.secret.slice(-4),
      },
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to update webhook:");
    return NextResponse.json(
      { error: "Failed to update webhook" },
      { status: 500 }
    );
  }
}

// DELETE /api/webhooks/[id] - Delete webhook
async function DELETE_HANDLER(_request: NextRequest, { params }: RouteParams) {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    
    // Verify ownership first
    const existing = await prisma.webhook.findFirst({
      where: { id, userId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Webhook not found" },
        { status: 404 }
      );
    }

    await prisma.webhook.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error({ err: error }, "Failed to delete webhook:");
    return NextResponse.json(
      { error: "Failed to delete webhook" },
      { status: 500 }
    );
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const PATCH = withErrorHandler(PATCH_HANDLER);

export const DELETE = withErrorHandler(DELETE_HANDLER);
