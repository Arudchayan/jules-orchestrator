import { env } from "@/env";
// Webhook management API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generateWebhookSecret } from "@/lib/integrations/utils";
import { auth } from "@/auth";
import { createWebhookSchema, validateBody } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { env } from "@/env";
import { logger } from "@/lib/logger";


type WebhookSummary = Awaited<ReturnType<typeof prisma.webhook.findMany>>[number];

// GET /api/webhooks - List all webhooks
async function GET_HANDLER(request: NextRequest) {
  // Rate limiting
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`webhooks:get:${ip}`, RATE_LIMITS.api);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  let activeRateLimit = rateLimit;

  const session = await auth();
  if (!session || !session.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rate limiting by user (prevent IP rotation bypass)
  const userId = session.user.email || session.user.id;
  if (userId) {
    const userRateLimit = checkRateLimit(`webhooks:get:user:${userId}`, RATE_LIMITS.api);
    activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

    if (!activeRateLimit.success) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: rateLimitHeaders(activeRateLimit) }
      );
    }
  }

  try {
    // Get user from DB
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const webhooks = (await prisma.webhook.findMany({
      where: {
        userId: user.id, // Only return webhooks owned by the user
      },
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
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch webhooks:");
    return NextResponse.json(
      { error: "Failed to fetch webhooks" },
      { status: 500 }
    );
  }
}

// POST /api/webhooks - Create a new webhook
async function POST_HANDLER(request: NextRequest) {
  // Rate limiting (stricter for write operations)
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`webhooks:post:${ip}`, RATE_LIMITS.write);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  let activeRateLimit = rateLimit;

  const session = await auth();
  if (!session || !session.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rate limiting by user (prevent IP rotation bypass)
  const userId = session.user.email || session.user.id;
  if (userId) {
    const userRateLimit = checkRateLimit(`webhooks:post:user:${userId}`, RATE_LIMITS.write);
    activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

    if (!activeRateLimit.success) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: rateLimitHeaders(activeRateLimit) }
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

    // Get user from DB
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name, workflowId } = validation.data;

    const webhook = await prisma.webhook.create({
      data: {
        name,
        secret: generateWebhookSecret(),
        workflowId: workflowId || null,
        isActive: true,
        userId: user.id, // Assign ownership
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
        triggerUrl: `${env.NEXT_PUBLIC_APP_URL || ""}/api/webhooks/${webhook.id}/trigger`,
      },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to create webhook:");
    return NextResponse.json(
      { error: "Failed to create webhook" },
      { status: 500 }
    );
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const POST = withErrorHandler(POST_HANDLER);
