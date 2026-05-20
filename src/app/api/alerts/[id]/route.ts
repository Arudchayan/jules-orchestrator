import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { updateAlertRuleSchema, validateBody } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";

interface RouteParams {
  params: Promise<{ id: string }>;
}

function errorResponse(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ error: message }, { status, headers });
}

function parseAlertRule(rule: any) {
  return {
    ...rule,
    conditions: JSON.parse(rule.conditions || "[]"),
    channels: JSON.parse(rule.channels || "[]"),
    escalations: JSON.parse(rule.escalations || "[]"),
  };
}

async function GET_HANDLER(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return errorResponse("Unauthorized", 401);
    }

    const { id } = await params;

    const [user, alert] = await Promise.all([
      prisma.user.findUnique({
        where: { email: session.user.email },
        include: { teamMemberships: true },
      }),
      prisma.alertRule.findUnique({
        where: { id },
      }),
    ]);

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    if (!alert) {
      return errorResponse("Alert rule not found", 404);
    }

    let isAuthorized = false;
    if (alert.userId === user.id) {
      isAuthorized = true;
    } else if (
      alert.teamId &&
      user.teamMemberships.some((m) => m.teamId === alert.teamId)
    ) {
      isAuthorized = true;
    }

    if (!isAuthorized) {
      return errorResponse("Forbidden", 403);
    }

    return NextResponse.json(
      { alert: parseAlertRule(alert) },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch alert rule:");
    return errorResponse("Failed to fetch alert rule", 500);
  }
}

async function PATCH_HANDLER(request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`alerts:patch:${ip}`, RATE_LIMITS.write);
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
      const userRateLimit = checkRateLimit(`alerts:patch:user:${userId}`, RATE_LIMITS.write);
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
    const validation = validateBody(updateAlertRuleSchema, body);
    if (!validation.success) {
      return errorResponse(validation.error, 400, rateLimitHeaders(activeRateLimit));
    }

    const { name, enabled, conditions, channels, message, escalations } = validation.data;

    const updateData: Record<string, any> = {};
    if (name !== undefined) updateData.name = name;
    if (enabled !== undefined) updateData.enabled = enabled;
    if (conditions !== undefined) updateData.conditions = JSON.stringify(conditions);
    if (channels !== undefined) updateData.channels = JSON.stringify(channels);
    if (message !== undefined) updateData.message = message;
    if (escalations !== undefined) updateData.escalations = JSON.stringify(escalations);

    const updateResult = await prisma.alertRule.updateMany({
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
      const existing = await prisma.alertRule.findUnique({
        where: { id },
      });
      if (!existing) {
        return errorResponse("Alert rule not found", 404);
      }
      return errorResponse("Forbidden", 403);
    }

    const updated = await prisma.alertRule.findUnique({
      where: { id },
    });

    return NextResponse.json(
      { alert: parseAlertRule(updated) },
      { headers: { ...rateLimitHeaders(activeRateLimit), "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to update alert rule:");
    return errorResponse("Failed to update alert rule", 500, rateLimitHeaders(activeRateLimit));
  }
}

async function DELETE_HANDLER(request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`alerts:delete:${ip}`, RATE_LIMITS.write);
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
      const userRateLimit = checkRateLimit(`alerts:delete:user:${userId}`, RATE_LIMITS.write);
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

    const deleteResult = await prisma.alertRule.deleteMany({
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
      const existing = await prisma.alertRule.findUnique({
        where: { id },
      });
      if (!existing) {
        return errorResponse("Alert rule not found", 404);
      }
      return errorResponse("Forbidden", 403);
    }

    return NextResponse.json(
      { success: true },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to delete alert rule:");
    return errorResponse("Failed to delete alert rule", 500, rateLimitHeaders(activeRateLimit));
  }
}

export const GET = withErrorHandler(GET_HANDLER);
export const PATCH = withErrorHandler(PATCH_HANDLER);
export const DELETE = withErrorHandler(DELETE_HANDLER);
