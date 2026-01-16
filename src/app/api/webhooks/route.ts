// Webhook management API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generateWebhookSecret } from "@/lib/integrations/utils";
import { auth } from "@/auth";

type WebhookSummary = Awaited<ReturnType<typeof prisma.webhook.findMany>>[number];

// GET /api/webhooks - List all webhooks
export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const webhooks = (await prisma.webhook.findMany({
      include: {
        workflow: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            invocations: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })) as WebhookSummary[];

    // Don't expose the full secret, just a preview
    const sanitized = webhooks.map((webhook) => ({
      ...webhook,
      secret: webhook.secret.slice(0, 8) + "..." + webhook.secret.slice(-4),
      secretPreview: webhook.secret.slice(0, 8),
    }));

    return NextResponse.json({ webhooks: sanitized });
  } catch (error) {
    console.error("Failed to fetch webhooks:", error);
    return NextResponse.json(
      { error: "Failed to fetch webhooks" },
      { status: 500 }
    );
  }
}

// POST /api/webhooks - Create a new webhook
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { name, workflowId } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Webhook name is required" },
        { status: 400 }
      );
    }

    const webhook = await prisma.webhook.create({
      data: {
        name,
        secret: generateWebhookSecret(),
        workflowId: workflowId || null,
        isActive: true,
      },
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
      webhook,
      // Return full secret only on creation
      triggerUrl: `${process.env.NEXT_PUBLIC_APP_URL || ""}/api/webhooks/${webhook.id}/trigger`,
    });
  } catch (error) {
    console.error("Failed to create webhook:", error);
    return NextResponse.json(
      { error: "Failed to create webhook" },
      { status: 500 }
    );
  }
}
