import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { updateRunbookSchema, validateBody } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";

interface RouteParams {
  params: Promise<{ id: string }>;
}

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

async function GET_HANDLER(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return errorResponse("Unauthorized", 401);
    }

    const { id } = await params;

    const [user, runbook] = await Promise.all([
      prisma.user.findUnique({
        where: { email: session.user.email },
        include: { teamMemberships: true },
      }),
      prisma.runbook.findUnique({
        where: { id },
      }),
    ]);

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    if (!runbook) {
      return errorResponse("Runbook not found", 404);
    }

    let isAuthorized = false;
    if (runbook.userId === user.id) {
      isAuthorized = true;
    } else if (
      runbook.teamId &&
      user.teamMemberships.some((m) => m.teamId === runbook.teamId)
    ) {
      isAuthorized = true;
    }

    if (!isAuthorized) {
      return errorResponse("Forbidden", 403);
    }

    return NextResponse.json(
      { runbook: parseRunbook(runbook) },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch runbook:");
    return errorResponse("Failed to fetch runbook", 500);
  }
}

async function PATCH_HANDLER(request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`runbooks:patch:${ip}`, RATE_LIMITS.write);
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
      const userRateLimit = checkRateLimit(`runbooks:patch:user:${userId}`, RATE_LIMITS.write);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);
      if (!activeRateLimit.success) {
        return errorResponse("Too many requests", 429, rateLimitHeaders(activeRateLimit));
      }
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { teamMemberships: true },
    });

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    const { id } = await params;
    const body = await request.json();
    const validation = validateBody(updateRunbookSchema, body);
    if (!validation.success) {
      return errorResponse(validation.error, 400, rateLimitHeaders(activeRateLimit));
    }

    const { name, description, steps, alertIds, scheduleIds } = validation.data;

    const updateData: Record<string, any> = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (steps !== undefined) updateData.steps = JSON.stringify(steps);
    if (alertIds !== undefined) updateData.alertIds = JSON.stringify(alertIds);
    if (scheduleIds !== undefined) updateData.scheduleIds = JSON.stringify(scheduleIds);

    const updateResult = await prisma.runbook.updateMany({
      where: {
        id,
        OR: [
          { userId: user.id },
          {
            teamId: {
              in: user.teamMemberships.map((m) => m.teamId),
            },
          },
        ],
      },
      data: updateData,
    });

    if (updateResult.count === 0) {
      const existing = await prisma.runbook.findUnique({
        where: { id },
      });
      if (!existing) {
        return errorResponse("Runbook not found", 404);
      }
      return errorResponse("Forbidden", 403);
    }

    const updated = await prisma.runbook.findUnique({
      where: { id },
    });

    return NextResponse.json(
      { runbook: parseRunbook(updated) },
      { headers: { ...rateLimitHeaders(activeRateLimit), "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to update runbook:");
    return errorResponse("Failed to update runbook", 500, rateLimitHeaders(activeRateLimit));
  }
}

async function DELETE_HANDLER(request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`runbooks:delete:${ip}`, RATE_LIMITS.write);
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
      const userRateLimit = checkRateLimit(`runbooks:delete:user:${userId}`, RATE_LIMITS.write);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);
      if (!activeRateLimit.success) {
        return errorResponse("Too many requests", 429, rateLimitHeaders(activeRateLimit));
      }
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { teamMemberships: true },
    });

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    const { id } = await params;

    const deleteResult = await prisma.runbook.deleteMany({
      where: {
        id,
        OR: [
          { userId: user.id },
          {
            teamId: {
              in: user.teamMemberships.map((m) => m.teamId),
            },
          },
        ],
      },
    });

    if (deleteResult.count === 0) {
      const existing = await prisma.runbook.findUnique({
        where: { id },
      });
      if (!existing) {
        return errorResponse("Runbook not found", 404);
      }
      return errorResponse("Forbidden", 403);
    }

    return NextResponse.json(
      { success: true },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to delete runbook:");
    return errorResponse("Failed to delete runbook", 500, rateLimitHeaders(activeRateLimit));
  }
}

export const GET = withErrorHandler(GET_HANDLER);
export const PATCH = withErrorHandler(PATCH_HANDLER);
export const DELETE = withErrorHandler(DELETE_HANDLER);
