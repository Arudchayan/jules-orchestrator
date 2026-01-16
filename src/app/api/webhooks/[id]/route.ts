// Individual webhook management
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generateWebhookSecret } from "@/lib/integrations/utils";
import { auth } from "@/auth";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/webhooks/[id] - Get webhook details
export async function GET(request: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    
    const webhook = await prisma.webhook.findUnique({
      where: { id },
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
    console.error("Failed to fetch webhook:", error);
    return NextResponse.json(
      { error: "Failed to fetch webhook" },
      { status: 500 }
    );
  }
}

// PATCH /api/webhooks/[id] - Update webhook
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const { name, workflowId, isActive, regenerateSecret } = body;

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
    console.error("Failed to update webhook:", error);
    return NextResponse.json(
      { error: "Failed to update webhook" },
      { status: 500 }
    );
  }
}

// DELETE /api/webhooks/[id] - Delete webhook
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    
    await prisma.webhook.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete webhook:", error);
    return NextResponse.json(
      { error: "Failed to delete webhook" },
      { status: 500 }
    );
  }
}
