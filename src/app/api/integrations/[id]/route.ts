// Individual integration management
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCachedConfig, encryptConfig, sanitizeConfig } from "@/lib/security";
import { auth } from "@/auth";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import { updateIntegrationSchema, validateBody } from "@/lib/validations";
import { withErrorHandler } from "@/lib/api-error-handler";
import {
  canReadIntegration,
  integrationErrorResponse,
  integrationWriteAccessWhere,
  resolveUserWithTeams,
} from "@/lib/integrations/api-helpers";
import { logger } from "@/lib/logger";

interface RouteParams {
  params: Promise<{ id: string }>;
}

function checkUserWriteRateLimit(
  session: Awaited<ReturnType<typeof auth>>,
  operation: string,
): ReturnType<typeof integrationErrorResponse> | null {
  const userId = session?.user?.id || session?.user?.email;
  if (!userId) return null;
  const limit = checkRateLimit(`integrations:${operation}:user:${userId}`, RATE_LIMITS.write);
  if (!limit.success) return integrationErrorResponse("Too many requests", 429, rateLimitHeaders(limit));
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

function isToggleOnlyUpdate(
  data: { name?: string; config?: Record<string, unknown>; isActive?: boolean },
): data is { isActive: boolean } {
  return data.isActive !== undefined && data.name === undefined && data.config === undefined;
}

async function resolveOwnershipError(id: string): Promise<ReturnType<typeof integrationErrorResponse>> {
  const existing = await prisma.integration.findUnique({ where: { id } });
  if (!existing) return integrationErrorResponse("Integration not found", 404);
  return integrationErrorResponse("Forbidden", 403);
}

// GET /api/integrations/[id] - Get integration details
async function GET_HANDLER(_request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return integrationErrorResponse("Unauthorized", 401);
    }

    const { id } = await params;

    const [user, integration] = await Promise.all([
      resolveUserWithTeams(session.user.email),
      prisma.integration.findUnique({
        where: { id },
        select: {
          id: true,
          type: true,
          name: true,
          config: true,
          isActive: true,
          lastSyncAt: true,
          createdAt: true,
          updatedAt: true,
          userId: true,
          teamId: true,
          events: {
            take: 50,
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              eventType: true,
              status: true,
              createdAt: true,
            },
          },
        },
      }),
    ]);

    if (!user) {
      return integrationErrorResponse("Unauthorized", 401);
    }

    if (!integration) {
      return integrationErrorResponse("Integration not found", 404);
    }

    if (!canReadIntegration(integration, user)) {
      return integrationErrorResponse("Forbidden", 403);
    }

    return NextResponse.json({
      integration: { ...integration, config: sanitizeConfig(getCachedConfig(integration)) },
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch integration:");
    return integrationErrorResponse("Failed to fetch integration", 500);
  }
}

// PATCH /api/integrations/[id] - Update integration
async function PATCH_HANDLER(request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(request);
  const baseRateLimit = checkRateLimit(`integrations:patch:${ip}`, RATE_LIMITS.write);
  if (!baseRateLimit.success) {
    return integrationErrorResponse("Too many requests", 429, rateLimitHeaders(baseRateLimit));
  }

  const activeRateLimit = baseRateLimit;

  try {
    const session = await auth();
    if (!hasSessionEmail(session)) {
      return integrationErrorResponse("Unauthorized", 401);
    }

    const userLimitError = checkUserWriteRateLimit(session, "patch");
    if (userLimitError) return userLimitError;

    const [user, { id }, body] = await Promise.all([
      resolveUserWithTeams(session.user.email),
      params,
      request.json(),
    ]);

    if (!user) {
      return integrationErrorResponse("Unauthorized", 401);
    }

    const validation = validateBody(updateIntegrationSchema, body);
    if (!validation.success) {
      return integrationErrorResponse(validation.error, 400, rateLimitHeaders(activeRateLimit));
    }

    const updateData = buildUpdateData(validation.data);
    const accessWhere = integrationWriteAccessWhere(user);

    const updateResult = await prisma.integration.updateMany({
      where: {
        id,
        ...accessWhere,
      },
      data: updateData,
    });

    if (updateResult.count === 0) return resolveOwnershipError(id);

    if (isToggleOnlyUpdate(validation.data)) {
      return NextResponse.json(
        { integration: { id, isActive: validation.data.isActive } },
        { headers: { ...rateLimitHeaders(activeRateLimit), "Cache-Control": "private, no-store" } },
      );
    }

    const integration = await prisma.integration.findUnique({ where: { id } });
    if (!integration) {
      return integrationErrorResponse("Integration not found", 404);
    }

    return NextResponse.json(
      { integration: { ...integration, config: sanitizeConfig(getCachedConfig(integration)) } },
      { headers: { ...rateLimitHeaders(activeRateLimit), "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to update integration:");
    return integrationErrorResponse("Failed to update integration", 500, rateLimitHeaders(activeRateLimit));
  }
}

// DELETE /api/integrations/[id] - Delete integration
async function DELETE_HANDLER(_request: NextRequest, { params }: RouteParams) {
  const ip = getClientIp(_request);
  const baseRateLimit = checkRateLimit(`integrations:delete:${ip}`, RATE_LIMITS.write);
  if (!baseRateLimit.success) {
    return integrationErrorResponse("Too many requests", 429, rateLimitHeaders(baseRateLimit));
  }

  const activeRateLimit = baseRateLimit;

  try {
    const session = await auth();
    if (!hasSessionEmail(session)) {
      return integrationErrorResponse("Unauthorized", 401);
    }

    const userLimitError = checkUserWriteRateLimit(session, "delete");
    if (userLimitError) return userLimitError;

    const [user, { id }] = await Promise.all([
      resolveUserWithTeams(session.user.email),
      params,
    ]);

    if (!user) {
      return integrationErrorResponse("Unauthorized", 401);
    }

    const deleteResult = await prisma.integration.deleteMany({
      where: {
        id,
        ...integrationWriteAccessWhere(user),
      },
    });

    if (deleteResult.count === 0) return resolveOwnershipError(id);

    return NextResponse.json({ success: true }, { headers: rateLimitHeaders(activeRateLimit) });
  } catch (error) {
    logger.error({ err: error }, "Failed to delete integration:");
    return integrationErrorResponse("Failed to delete integration", 500, rateLimitHeaders(activeRateLimit));
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const PATCH = withErrorHandler(PATCH_HANDLER);

export const DELETE = withErrorHandler(DELETE_HANDLER);
