// Activity Feed API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { createActivitySchema, paginationSchema, validateBody, validateQuery } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";


// GET /api/activity - Get activity feed
async function GET_HANDLER(request: NextRequest) {
  // Rate limiting
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`activity:get:${ip}`, RATE_LIMITS.api);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Secure: Get user from DB to enforce ownership
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;

    // Validate pagination
    const paginationResult = validateQuery(paginationSchema, searchParams);
    const limit = paginationResult.success ? paginationResult.data.limit : 50;
    const offset = paginationResult.success ? paginationResult.data.offset : 0;
    const type = searchParams.get("type");

    // Enforce userId filter
    const where: Record<string, unknown> = {
      userId: user.id
    };

    if (type) {
      where.type = type;
    }

    const activities = await prisma.activityLog.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      take: Math.min(limit, 100), // Enforce max limit
      skip: offset,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
        session: {
          select: {
            id: true,
            title: true,
            state: true,
          },
        },
      },
    });

    const total = await prisma.activityLog.count({ where });

    return NextResponse.json(
      {
        activities,
        pagination: {
          total,
          limit,
          offset,
          hasMore: offset + activities.length < total,
        },
      },
      { headers: rateLimitHeaders(rateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch activity:");
    return NextResponse.json(
      { error: "Failed to fetch activity" },
      { status: 500 }
    );
  }
}

// POST /api/activity - Log an activity
async function POST_HANDLER(request: NextRequest) {
  // Rate limiting (stricter for write operations)
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`activity:post:${ip}`, RATE_LIMITS.write);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  let activeRateLimit = rateLimit;

  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limiting - Layer 2: User-based (Defense in Depth)
    const email = session.user.email;
    const userRateLimit = checkRateLimit(`activity:post:user:${email}`, RATE_LIMITS.write);
    activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

    if (!activeRateLimit.success) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: rateLimitHeaders(activeRateLimit) }
      );
    }

    const body = await request.json();

    // Validate with Zod
    const validation = validateBody(createActivitySchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    const { type, action, entityType, entityId, metadata, sessionId } = validation.data;

    // Find user in DB to link activity
    const dbUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    const activity = await prisma.activityLog.create({
      data: {
        type,
        action,
        entityType,
        entityId,
        metadata: metadata ? JSON.stringify(metadata) : null,
        userId: dbUser?.id, // Securely link to authenticated user
        sessionId,
      },
    });

    return NextResponse.json(
      { activity },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to log activity:");
    return NextResponse.json(
      { error: "Failed to log activity" },
      { status: 500 }
    );
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const POST = withErrorHandler(POST_HANDLER);
