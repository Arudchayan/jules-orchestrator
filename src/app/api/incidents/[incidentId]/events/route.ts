import { withErrorHandler } from "@/lib/api-error-handler";
// Incident timeline events API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import {
  createIncidentTimelineEventSchema,
  validateBody,
} from "@/lib/validations";
import { logger } from "@/lib/logger";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMITS,
  rateLimitHeaders,
} from "@/lib/rate-limit";

interface RouteParams {
  params: Promise<{
    incidentId: string;
  }>;
}

async function GET_HANDLER(request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`incidents:events:get:${ip}`, RATE_LIMITS.api);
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

    const { incidentId } = await params;

    const events = await prisma.incidentTimelineEvent.findMany({
      where: { incidentId },
      orderBy: { occurredAt: "asc" },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true, image: true },
        },
      },
    });

    return NextResponse.json(
      { events },
      { headers: rateLimitHeaders(rateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch incident events:");
    return NextResponse.json(
      { error: "Failed to fetch incident events" },
      { status: 500 }
    );
  }
}

async function POST_HANDLER(request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`incidents:events:post:${ip}`, RATE_LIMITS.write);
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

    const email = session.user.email;
    const userRateLimit = checkRateLimit(`incidents:events:post:user:${email}`, RATE_LIMITS.write);
    if (!userRateLimit.success) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: rateLimitHeaders(userRateLimit) }
      );
    }

    const body = await request.json();
    const validation = validateBody(createIncidentTimelineEventSchema, body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const { type, summary, details, occurredAt } = validation.data;

    const dbUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    const { incidentId } = await params;

    const event = await prisma.incidentTimelineEvent.create({
      data: {
        incidentId,
        type,
        summary,
        details,
        occurredAt: occurredAt ? new Date(occurredAt) : undefined,
        createdById: dbUser?.id,
      },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true, image: true },
        },
      },
    });

    return NextResponse.json(
      { event },
      { headers: rateLimitHeaders(rateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to create incident event:");
    return NextResponse.json(
      { error: "Failed to create incident event" },
      { status: 500 }
    );
  }
}



export const GET = withErrorHandler(GET_HANDLER);
export const POST = withErrorHandler(POST_HANDLER);
