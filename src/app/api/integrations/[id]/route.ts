// Individual integration management
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCachedConfig, encryptConfig, sanitizeConfig } from "@/lib/security";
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

function checkUserWriteRateLimit(
  session: Awaited<ReturnType<typeof auth>>,
  operation: string,
): ReturnType<typeof errorResponse> | null {
  const userId = session?.user?.id || session?.user?.email;
  if (!userId) return null;
  const limit = checkRateLimit(`integrations:${operation}:user:${userId}`, RATE_LIMITS.write);
  if (!limit.success) return errorResponse("Too many requests", 429, rateLimitHeaders(limit));
  return null;
}

function hasSessionEmail(
  session: Awaited<ReturnType<typeof auth>>,
): session is Awaited<ReturnType<typeof auth>> & { user: { email: string } } {
  return !!session?.user?.email;
}

function buildUpdateData(
  data: { name?: string; config?: Record<string, unknown>; isActive?: boolean },
): Record<string, unknown> {
  const update: Record<string, unknown> = {};
  if (data.name !== undefined) update.name = data.name;
  if (data.config !== undefined) update.config = encryptConfig(data.config);
  if (data.isActive !== undefined) update.isActive = data.isActive;
  return update;
}

async function resolveOwnershipError(id: string): Promise<ReturnType<typeof errorResponse>> {
  const existing = await prisma.integration.findUnique({ where: { id } });
  if (!existing) return errorResponse("Integration not found", 404);
  return errorResponse("Forbidden", 403);
}

// GET /api/integrations/[id] - Get integration details
async function GET_HANDLER(_request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return errorResponse("Unauthorized", 401);
    }

    const { id } = await params;

    const [user, integration] = await Promise.all([
      prisma.user.findUnique({
        where: { email: session.user.email },
        include: { teamMemberships: true },
      }),
      prisma.integration.findUnique({
        where: { id },
        include: {
          events: {
            take: 50,
            orderBy: {
              createdAt: "desc",
            },
          },
        },
      }),
    ]);

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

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
      integration: { ...integration, config: sanitizeConfig(getCachedConfig(integration)) },
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch integration:");
    return errorResponse("Failed to fetch integration", 500);
  }
}

// PATCH /api/integrations/[id] - Update integration
async function PATCH_HANDLER(request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(request);
  const baseRateLimit = checkRateLimit(`integrations:patch:${ip}`, RATE_LIMITS.write);
  if (!baseRateLimit.success) {
    return errorResponse("Too many requests", 429, rateLimitHeaders(baseRateLimit));
  }

  const activeRateLimit = baseRateLimit;

  try {
    const session = await auth();
    if (!hasSessionEmail(session)) {
      return errorResponse("Unauthorized", 401);
    }

    const userLimitError = checkUserWriteRateLimit(session, "patch");
    if (userLimitError) return userLimitError;

    const [user, { id }, body] = await Promise.all([
      prisma.user.findUnique({
        where: { email: session.user.email },
        include: { teamMemberships: true },
      }),
      params,
      request.json(),
    ]);

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    const validation = validateBody(updateIntegrationSchema, body);
    if (!validation.success) {
      return errorResponse(validation.error, 400, rateLimitHeaders(activeRateLimit));
    }

    const updateData = buildUpdateData(validation.data);

    const updateResult = await prisma.integration.updateMany({
      where: {
        id,
        OR: [
          { userId: user.id },
          {
            teamId: {
              in: user.teamMemberships.map((m: { teamId: string }) => m.teamId),
            },
          },
        ],
      },
      data: updateData,
    });

    if (updateResult.count === 0) return resolveOwnershipError(id);

    const integration = await prisma.integration.findUnique({ where: { id } });
    if (!integration) {
      return errorResponse("Integration not found", 404);
    }

    return NextResponse.json(
      { integration: { ...integration, config: sanitizeConfig(getCachedConfig(integration)) } },
      { headers: { ...rateLimitHeaders(activeRateLimit), "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to update integration:");
    return errorResponse("Failed to update integration", 500, rateLimitHeaders(activeRateLimit));
  }
}

// DELETE /api/integrations/[id] - Delete integration
async function DELETE_HANDLER(_request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(_request);
  const baseRateLimit = checkRateLimit(`integrations:delete:${ip}`, RATE_LIMITS.write);
  if (!baseRateLimit.success) {
    return errorResponse("Too many requests", 429, rateLimitHeaders(baseRateLimit));
  }

  const activeRateLimit = baseRateLimit;

  try {
    const session = await auth();
    if (!hasSessionEmail(session)) {
      return errorResponse("Unauthorized", 401);
    }

    const userLimitError = checkUserWriteRateLimit(session, "delete");
    if (userLimitError) return userLimitError;

    const [user, { id }] = await Promise.all([
      prisma.user.findUnique({
        where: { email: session.user.email },
        include: { teamMemberships: true },
      }),
      params,
    ]);

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    const deleteResult = await prisma.integration.deleteMany({
      where: {
        id,
        OR: [
          { userId: user.id },
          {
            teamId: {
              in: user.teamMemberships.map((m: { teamId: string }) => m.teamId),
            },
          },
        ],
      },
    });

    if (deleteResult.count === 0) return resolveOwnershipError(id);

    return NextResponse.json({ success: true }, { headers: rateLimitHeaders(activeRateLimit) });
  } catch (error) {
    logger.error({ err: error }, "Failed to delete integration:");
    return errorResponse("Failed to delete integration", 500, rateLimitHeaders(activeRateLimit));
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const PATCH = withErrorHandler(PATCH_HANDLER);

export const DELETE = withErrorHandler(DELETE_HANDLER);
