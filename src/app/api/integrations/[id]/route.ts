// Individual integration management
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { decryptConfig, encryptConfig, sanitizeConfig } from "@/lib/security";
import { auth } from "@/auth";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import { updateIntegrationSchema, validateBody } from "@/lib/validations";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";


interface RouteParams {
  params: Promise<{ id: string }>;
}

function errorResponse(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ error: message }, { status, headers });
}

// GET /api/integrations/[id] - Get integration details
async function GET_HANDLER(_request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return errorResponse("Unauthorized", 401);
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { teamMemberships: true },
    });

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    const { id } = await params;

    const integration = await prisma.integration.findUnique({
      where: { id },
      include: {
        events: {
          take: 50,
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!integration) {
      return errorResponse("Integration not found", 404);
    }

    // Authorization check
    let isAuthorized = false;

    // 1. Owner
    if (integration.userId === user.id) {
      isAuthorized = true;
    }
    // 2. Team Member (if teamId is present)
    else if (
      integration.teamId &&
      user.teamMemberships.some((membership: { teamId: string }) => membership.teamId === integration.teamId)
    ) {
      isAuthorized = true;
    }
    // 3. Global row (userId and teamId null): readable by any authenticated user; avoid unless intentional.
    else if (!integration.userId && !integration.teamId) {
      isAuthorized = true;
    }

    if (!isAuthorized) {
      return errorResponse("Forbidden", 403);
    }

    return NextResponse.json({
      integration: {
        ...integration,
        config: sanitizeConfig(
          typeof integration.config === "string"
            ? (() => {
                try {
                  return decryptConfig(integration.config)
                } catch {
                  return integration.config
                }
              })()
            : integration.config
        ),
      },
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch integration:");
    return errorResponse("Failed to fetch integration", 500);
  }
}

// PATCH /api/integrations/[id] - Update integration
async function PATCH_HANDLER(request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`integrations:patch:${ip}`, RATE_LIMITS.write);
  if (!rateLimit.success) {
    return errorResponse("Too many requests", 429, rateLimitHeaders(rateLimit));
  }

  const activeRateLimit = rateLimit;

  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return errorResponse("Unauthorized", 401);
    }

    const userId = session.user.id || session.user.email;
    if (userId) {
      const userRateLimit = checkRateLimit(`integrations:patch:user:${userId}`, RATE_LIMITS.write);
      if (!userRateLimit.success) {
        return errorResponse("Too many requests", 429, rateLimitHeaders(userRateLimit));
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
    const validation = validateBody(updateIntegrationSchema, body);
    if (!validation.success) {
      return errorResponse(validation.error, 400, rateLimitHeaders(activeRateLimit));
    }

    const { name, config, isActive } = validation.data;

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (config !== undefined) updateData.config = encryptConfig(config);
    if (isActive !== undefined) updateData.isActive = isActive;

    // Update with ownership check in a single query
    const updateResult = await prisma.integration.updateMany({
      where: {
        id,
        OR: [
          { userId: user.id },
          {
            teamId: {
              in: user.teamMemberships.map((membership: { teamId: string }) => membership.teamId),
            },
          },
        ],
      },
      data: updateData,
    });

    if (updateResult.count === 0) {
      // Distinguish between 404 and 403
      const existing = await prisma.integration.findUnique({
        where: { id },
      });

      if (!existing) {
        return errorResponse("Integration not found", 404);
      }
      return errorResponse("Forbidden", 403);
    }

    const integration = await prisma.integration.findUnique({
      where: { id },
    });

    if (!integration) {
      return errorResponse("Integration not found", 404);
    }

    return NextResponse.json(
      {
        integration: {
          ...integration,
          config: sanitizeConfig(
            typeof integration.config === "string"
              ? (() => {
                  try {
                    return decryptConfig(integration.config)
                  } catch {
                    return integration.config
                  }
                })()
              : integration.config
          ),
        },
      },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to update integration:");
    return errorResponse("Failed to update integration", 500, rateLimitHeaders(activeRateLimit));
  }
}

// DELETE /api/integrations/[id] - Delete integration
async function DELETE_HANDLER(_request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(_request);
  const rateLimit = checkRateLimit(`integrations:delete:${ip}`, RATE_LIMITS.write);
  if (!rateLimit.success) {
    return errorResponse("Too many requests", 429, rateLimitHeaders(rateLimit));
  }

  const activeRateLimit = rateLimit;

  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return errorResponse("Unauthorized", 401);
    }

    const userId = session.user.id || session.user.email;
    if (userId) {
      const userRateLimit = checkRateLimit(`integrations:delete:user:${userId}`, RATE_LIMITS.write);
      if (!userRateLimit.success) {
        return errorResponse("Too many requests", 429, rateLimitHeaders(userRateLimit));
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

    // Delete with ownership check in a single query
    const deleteResult = await prisma.integration.deleteMany({
      where: {
        id,
        OR: [
          { userId: user.id },
          {
            teamId: {
              in: user.teamMemberships.map((membership: { teamId: string }) => membership.teamId),
            },
          },
        ],
      },
    });

    if (deleteResult.count === 0) {
      // Distinguish between 404 and 403
      const existing = await prisma.integration.findUnique({
        where: { id },
      });

      if (!existing) {
        return errorResponse("Integration not found", 404);
      }
      return errorResponse("Forbidden", 403);
    }

    return NextResponse.json({ success: true }, { headers: rateLimitHeaders(activeRateLimit) });
  } catch (error) {
    logger.error({ err: error }, "Failed to delete integration:");
    return errorResponse("Failed to delete integration", 500, rateLimitHeaders(activeRateLimit));
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const PATCH = withErrorHandler(PATCH_HANDLER);

export const DELETE = withErrorHandler(DELETE_HANDLER);
