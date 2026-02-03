// Webhook management API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generateWebhookSecret } from "@/lib/integrations/utils";
import { auth } from "@/auth";
import { createWebhookSchema, validateBody } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";

type WebhookSummary = Awaited<ReturnType<typeof prisma.webhook.findMany>>[number];

// GET /api/webhooks - List all webhooks
export async function GET(request: NextRequest) {
  // Rate limiting
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`webhooks:get:${ip}`, RATE_LIMITS.api);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rate limiting by user (prevent IP rotation bypass)
  const userId = session.user?.email || session.user?.id;
  if (userId) {
    const userRateLimit = checkRateLimit(`webhooks:get:user:${userId}`, RATE_LIMITS.api);
    if (!userRateLimit.success) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: rateLimitHeaders(userRateLimit) }
      );
    }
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

    return NextResponse.json(
      { webhooks: sanitized },
      { headers: rateLimitHeaders(rateLimit) }
    );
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
  // Rate limiting (stricter for write operations)
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`webhooks:post:${ip}`, RATE_LIMITS.write);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rate limiting by user (prevent IP rotation bypass)
  const userId = session.user?.email || session.user?.id;
  if (userId) {
    const userRateLimit = checkRateLimit(`webhooks:post:user:${userId}`, RATE_LIMITS.write);
    if (!userRateLimit.success) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: rateLimitHeaders(userRateLimit) }
      );
    }
  }

  try {
    const body = await request.json();

    // Validate with Zod
    const validation = validateBody(createWebhookSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    const { name, workflowId } = validation.data;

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

    return NextResponse.json(
      {
        webhook,
        // Return full secret only on creation
        triggerUrl: `${process.env.NEXT_PUBLIC_APP_URL || ""}/api/webhooks/${webhook.id}/trigger`,
      },
      { headers: rateLimitHeaders(rateLimit) }
    );
  } catch (error) {
    console.error("Failed to create webhook:", error);
    return NextResponse.json(
      { error: "Failed to create webhook" },
      { status: 500 }
    );
  }
}
