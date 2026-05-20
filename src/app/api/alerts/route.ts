import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { createAlertRuleSchema, validateBody } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import { env } from "@/env";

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

async function GET_HANDLER(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`alerts:get:${ip}`, RATE_LIMITS.api);
  if (!rateLimit.success) {
    return errorResponse("Too many requests", 429, rateLimitHeaders(rateLimit));
  }

  let activeRateLimit = rateLimit;

  try {
    const session = await auth();
    const e2eBypass = env.E2E_BYPASS_AUTH === "true";

    if (!session?.user?.email && e2eBypass) {
      return NextResponse.json(
        { alerts: [] },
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
      const userRateLimit = checkRateLimit(`alerts:get:user:${userId}`, RATE_LIMITS.api);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

      if (!activeRateLimit.success) {
        return errorResponse("Too many requests", 429, rateLimitHeaders(activeRateLimit));
      }
    }

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    const teamIds = user.teamMemberships.map((m) => m.teamId);

    const alerts = await prisma.alertRule.findMany({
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

    const parsed = alerts.map(parseAlertRule);

    return NextResponse.json(
      { alerts: parsed },
      { headers: { ...rateLimitHeaders(activeRateLimit), "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch alert rules:");
    return errorResponse("Failed to fetch alert rules", 500, rateLimitHeaders(activeRateLimit));
  }
}

async function POST_HANDLER(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`alerts:post:${ip}`, RATE_LIMITS.write);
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
      const userRateLimit = checkRateLimit(`alerts:post:user:${userId}`, RATE_LIMITS.write);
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
    const validation = validateBody(createAlertRuleSchema, body);
    if (!validation.success) {
      return errorResponse(validation.error, 400);
    }

    const { name, enabled, conditions, channels, message, escalations } = validation.data;

    const alert = await prisma.alertRule.create({
      data: {
        name,
        enabled,
        conditions: JSON.stringify(conditions),
        channels: JSON.stringify(channels),
        message,
        escalations: JSON.stringify(escalations),
        userId: user.id,
      },
    });

    return NextResponse.json(
      { alert: parseAlertRule(alert) },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to create alert rule:");
    return errorResponse("Failed to create alert rule", 500, rateLimitHeaders(activeRateLimit));
  }
}

export const GET = withErrorHandler(GET_HANDLER);
export const POST = withErrorHandler(POST_HANDLER);
