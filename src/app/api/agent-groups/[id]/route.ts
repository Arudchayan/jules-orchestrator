import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { updateAgentGroupSchema, validateBody } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";

interface RouteParams {
  params: Promise<{ id: string }>;
}

function errorResponse(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ error: message }, { status, headers });
}

function parseAgentGroup(group: any) {
  return {
    ...group,
    capabilities: JSON.parse(group.capabilities || "[]"),
  };
}

async function GET_HANDLER(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return errorResponse("Unauthorized", 401);
    }

    const { id } = await params;

    const [user, group] = await Promise.all([
      prisma.user.findUnique({
        where: { email: session.user.email },
        include: { teamMemberships: true },
      }),
      prisma.agentGroup.findUnique({
        where: { id },
      }),
    ]);

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    if (!group) {
      return errorResponse("Agent group not found", 404);
    }

    let isAuthorized = false;
    if (group.userId === user.id) {
      isAuthorized = true;
    } else if (
      group.teamId &&
      user.teamMemberships.some((m) => m.teamId === group.teamId)
    ) {
      isAuthorized = true;
    }

    if (!isAuthorized) {
      return errorResponse("Forbidden", 403);
    }

    return NextResponse.json(
      { agentGroup: parseAgentGroup(group) },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch agent group:");
    return errorResponse("Failed to fetch agent group", 500);
  }
}

async function PATCH_HANDLER(request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`agent-groups:patch:${ip}`, RATE_LIMITS.write);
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
      const userRateLimit = checkRateLimit(`agent-groups:patch:user:${userId}`, RATE_LIMITS.write);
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
    const validation = validateBody(updateAgentGroupSchema, body);
    if (!validation.success) {
      return errorResponse(validation.error, 400, rateLimitHeaders(activeRateLimit));
    }

    const { name, description, framework, capabilities, endpoint } = validation.data;

    const updateData: Record<string, any> = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (framework !== undefined) updateData.framework = framework;
    if (capabilities !== undefined) updateData.capabilities = JSON.stringify(capabilities);
    if (endpoint !== undefined) updateData.endpoint = endpoint;

    const updateResult = await prisma.agentGroup.updateMany({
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
      const existing = await prisma.agentGroup.findUnique({
        where: { id },
      });
      if (!existing) {
        return errorResponse("Agent group not found", 404);
      }
      return errorResponse("Forbidden", 403);
    }

    const updated = await prisma.agentGroup.findUnique({
      where: { id },
    });

    return NextResponse.json(
      { agentGroup: parseAgentGroup(updated) },
      { headers: { ...rateLimitHeaders(activeRateLimit), "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to update agent group:");
    return errorResponse("Failed to update agent group", 500, rateLimitHeaders(activeRateLimit));
  }
}

async function DELETE_HANDLER(request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`agent-groups:delete:${ip}`, RATE_LIMITS.write);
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
      const userRateLimit = checkRateLimit(`agent-groups:delete:user:${userId}`, RATE_LIMITS.write);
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

    const deleteResult = await prisma.agentGroup.deleteMany({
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
      const existing = await prisma.agentGroup.findUnique({
        where: { id },
      });
      if (!existing) {
        return errorResponse("Agent group not found", 404);
      }
      return errorResponse("Forbidden", 403);
    }

    return NextResponse.json(
      { success: true },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to delete agent group:");
    return errorResponse("Failed to delete agent group", 500, rateLimitHeaders(activeRateLimit));
  }
}

export const GET = withErrorHandler(GET_HANDLER);
export const PATCH = withErrorHandler(PATCH_HANDLER);
export const DELETE = withErrorHandler(DELETE_HANDLER);
