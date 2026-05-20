import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { createCustomSkillSchema, validateBody } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import { env } from "@/env";

function errorResponse(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ error: message }, { status, headers });
}

async function GET_HANDLER(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`skills:get:${ip}`, RATE_LIMITS.api);
  if (!rateLimit.success) {
    return errorResponse("Too many requests", 429, rateLimitHeaders(rateLimit));
  }

  let activeRateLimit = rateLimit;

  try {
    const session = await auth();
    const e2eBypass = env.E2E_BYPASS_AUTH === "true";

    if (!session?.user?.email && e2eBypass) {
      return NextResponse.json(
        { skills: [] },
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
      const userRateLimit = checkRateLimit(`skills:get:user:${userId}`, RATE_LIMITS.api);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

      if (!activeRateLimit.success) {
        return errorResponse("Too many requests", 429, rateLimitHeaders(activeRateLimit));
      }
    }

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    const teamIds = user.teamMemberships.map((m) => m.teamId);

    const skills = await prisma.customSkill.findMany({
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

    return NextResponse.json(
      { skills },
      { headers: { ...rateLimitHeaders(activeRateLimit), "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch skills:");
    return errorResponse("Failed to fetch skills", 500, rateLimitHeaders(activeRateLimit));
  }
}

async function POST_HANDLER(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`skills:post:${ip}`, RATE_LIMITS.write);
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
      const userRateLimit = checkRateLimit(`skills:post:user:${userId}`, RATE_LIMITS.write);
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
    const validation = validateBody(createCustomSkillSchema, body);
    if (!validation.success) {
      return errorResponse(validation.error, 400);
    }

    const { name, description, code, isEnabled } = validation.data;

    const skill = await prisma.customSkill.create({
      data: {
        name,
        description,
        code,
        isEnabled,
        userId: user.id,
      },
    });

    return NextResponse.json(
      { skill },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to create skill:");
    return errorResponse("Failed to create skill", 500, rateLimitHeaders(activeRateLimit));
  }
}

export const GET = withErrorHandler(GET_HANDLER);
export const POST = withErrorHandler(POST_HANDLER);
