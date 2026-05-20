import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { createRunbookSchema, validateBody } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import { env } from "@/env";

function errorResponse(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ error: message }, { status, headers });
}

function parseRunbook(runbook: any) {
  return {
    ...runbook,
    steps: JSON.parse(runbook.steps || "[]"),
    alertIds: JSON.parse(runbook.alertIds || "[]"),
    scheduleIds: JSON.parse(runbook.scheduleIds || "[]"),
  };
}

async function GET_HANDLER(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`runbooks:get:${ip}`, RATE_LIMITS.api);
  if (!rateLimit.success) {
    return errorResponse("Too many requests", 429, rateLimitHeaders(rateLimit));
  }

  let activeRateLimit = rateLimit;

  try {
    const session = await auth();
    const e2eBypass = env.E2E_BYPASS_AUTH === "true";

    if (!session?.user?.email && e2eBypass) {
      return NextResponse.json(
        { runbooks: [] },
        { headers: rateLimitHeaders(activeRateLimit) }
      );
    }

    const user = session?.user?.email
      ? await prisma.user.findUnique({
          where: { email: session.user.email },
          include: {
            teamMemberships: {
              select: {
                teamId: true,
              },
            },
          },
        })
      : null;

    const userId = session?.user?.id || session?.user?.email;
    if (userId) {
      const userRateLimit = checkRateLimit(`runbooks:get:user:${userId}`, RATE_LIMITS.api);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

      if (!activeRateLimit.success) {
        return errorResponse("Too many requests", 429, rateLimitHeaders(activeRateLimit));
      }
    }

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    const teamIds = user.teamMemberships.map((m) => m.teamId);

    const runbooks = await prisma.runbook.findMany({
      where: {
        OR: [
          { userId: user.id },
          { teamId: { in: teamIds } },
        ],
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const parsed = runbooks.map(parseRunbook);

    return NextResponse.json(
      { runbooks: parsed },
      { headers: { ...rateLimitHeaders(activeRateLimit), "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch runbooks:");
    return errorResponse("Failed to fetch runbooks", 500, rateLimitHeaders(activeRateLimit));
  }
}

async function POST_HANDLER(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`runbooks:post:${ip}`, RATE_LIMITS.write);
  if (!rateLimit.success) {
    return errorResponse("Too many requests", 429, rateLimitHeaders(rateLimit));
  }

  let activeRateLimit = rateLimit;

  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return errorResponse("Unauthorized", 401);
    }

    const userId = session.user.id || session.user.email;
    if (userId) {
      const userRateLimit = checkRateLimit(`runbooks:post:user:${userId}`, RATE_LIMITS.write);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

      if (!activeRateLimit.success) {
        return errorResponse("Too many requests", 429, rateLimitHeaders(activeRateLimit));
      }
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    const body = await request.json();
    const validation = validateBody(createRunbookSchema, body);
    if (!validation.success) {
      return errorResponse(validation.error, 400);
    }

    const { name, description, steps, alertIds, scheduleIds } = validation.data;

    const runbook = await prisma.runbook.create({
      data: {
        name,
        description,
        steps: JSON.stringify(steps),
        alertIds: JSON.stringify(alertIds),
        scheduleIds: JSON.stringify(scheduleIds),
        userId: user.id,
      },
    });

    return NextResponse.json(
      { runbook: parseRunbook(runbook) },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to create runbook:");
    return errorResponse("Failed to create runbook", 500, rateLimitHeaders(activeRateLimit));
  }
}

export const GET = withErrorHandler(GET_HANDLER);
export const POST = withErrorHandler(POST_HANDLER);
