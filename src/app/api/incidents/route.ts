import { withErrorHandler } from "@/lib/api-error-handler";
// Incident API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import {
  createIncidentSchema,
  paginationSchema,
  validateBody,
  validateQuery,
} from "@/lib/validations";
import { logger } from "@/lib/logger";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMITS,
  rateLimitHeaders,
  combineRateLimits,
} from "@/lib/rate-limit";

async function GET_HANDLER(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`incidents:get:${ip}`, RATE_LIMITS.api);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const paginationResult = validateQuery(paginationSchema, searchParams);
    const limit = paginationResult.success ? paginationResult.data.limit : 50;
    const offset = paginationResult.success ? paginationResult.data.offset : 0;

    const incidents = await prisma.incident.findMany({
      orderBy: {
        startedAt: "desc",
      },
      take: Math.min(limit, 100),
      skip: offset,
      include: {
        _count: {
          select: { timelineEvents: true },
        },
        timelineEvents: {
          select: { occurredAt: true },
          orderBy: { occurredAt: "desc" },
          take: 1,
        },
      },
    });

    const total = await prisma.incident.count();

    return NextResponse.json(
      {
        incidents: incidents.map((incident) => {
          const { _count, timelineEvents, ...rest } = incident
          return {
            ...rest,
            eventCount: _count.timelineEvents,
            lastEventAt: timelineEvents[0]?.occurredAt ?? null,
          }
        }),
        pagination: {
          total,
          limit,
          offset,
          hasMore: offset + incidents.length < total,
        },
      },
      { headers: rateLimitHeaders(rateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch incidents:");
    return NextResponse.json(
      { error: "Failed to fetch incidents" },
      { status: 500 }
    );
  }
}

async function POST_HANDLER(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`incidents:post:${ip}`, RATE_LIMITS.write);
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

    const email = session.user.email;
    const userRateLimit = checkRateLimit(`incidents:post:user:${email}`, RATE_LIMITS.write);
    activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

    if (!activeRateLimit.success) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: rateLimitHeaders(activeRateLimit) }
      );
    }

    const body = await request.json();
    const validation = validateBody(createIncidentSchema, body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const { title, description, status, severity, startedAt } = validation.data;

    const dbUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    const incident = await prisma.incident.create({
      data: {
        title,
        description,
        status,
        severity,
        startedAt: startedAt ? new Date(startedAt) : undefined,
        timelineEvents: {
          create: {
            type: "created",
            summary: "Incident created",
            occurredAt: startedAt ? new Date(startedAt) : undefined,
            createdById: dbUser?.id,
          },
        },
      },
      include: {
        timelineEvents: true,
      },
    });

    return NextResponse.json(
      { incident },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to create incident:");
    return NextResponse.json(
      { error: "Failed to create incident" },
      { status: 500 }
    );
  }
}



export const GET = withErrorHandler(GET_HANDLER);
export const POST = withErrorHandler(POST_HANDLER);
