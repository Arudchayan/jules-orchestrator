// Integration management API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { createIntegrationSchema, validateBody } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { encryptConfig, sanitizeConfig, getCachedConfig } from "@/lib/security";

const integrationListSelect = {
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
  _count: {
    select: {
      events: true,
    },
  },
} as const;

type IntegrationListRow = {
  id: string;
  type: string;
  name: string;
  config: string;
  isActive: boolean;
  lastSyncAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  userId: string | null;
  teamId: string | null;
  _count: { events: number };
};

/** List cards only need non-secret config metadata; skip full sanitize traversal. */
function extractIntegrationListConfig(config: unknown): Record<string, unknown> {
  if (typeof config !== "object" || config === null || Array.isArray(config)) {
    return {};
  }

  const obj = config as Record<string, unknown>;
  const safe: Record<string, unknown> = {};

  if (Array.isArray(obj.secretScopes)) {
    safe.secretScopes = obj.secretScopes;
  }
  if (typeof obj.rotationReminderDays === "number") {
    safe.rotationReminderDays = obj.rotationReminderDays;
  }

  return safe;
}
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import { env } from "@/env";


function errorResponse(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ error: message }, { status, headers });
}

// GET /api/integrations - List all integrations
async function GET_HANDLER(request: NextRequest) {
  // Rate limiting
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`integrations:get:${ip}`, RATE_LIMITS.api);
  if (!rateLimit.success) {
    return errorResponse("Too many requests", 429, rateLimitHeaders(rateLimit));
  }

  let activeRateLimit = rateLimit;

  try {
    const session = await auth();
    const e2eBypass = env.E2E_BYPASS_AUTH === "true";

    // E2E bypass without a session: never impersonate a DB user (avoids leaking another user's integrations).
    if (!session?.user?.email && e2eBypass) {
      return NextResponse.json(
        { integrations: [] },
        { headers: rateLimitHeaders(activeRateLimit) },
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

    // Rate limiting by user (prevent IP rotation bypass)
    const userId = session?.user?.id || session?.user?.email;
    if (userId) {
      const userRateLimit = checkRateLimit(`integrations:get:user:${userId}`, RATE_LIMITS.api);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

      if (!activeRateLimit.success) {
        return errorResponse("Too many requests", 429, rateLimitHeaders(activeRateLimit));
      }
    }

    if (!user) {
      return errorResponse("Unauthorized", 401);
    }

    const teamIds = user.teamMemberships.map((membership: { teamId: string }) => membership.teamId);

    // Rows with userId and teamId both null are treated as global catalog entries: visible to every
    // authenticated user. Do not insert such rows unless that is intentional; there is no repo seed data.
    const integrations = (await prisma.integration.findMany({
      where: {
        OR: [
          { userId: user.id },
          { AND: [{ userId: null }, { teamId: null }] },
          { teamId: { in: teamIds } },
        ],
      },
      select: integrationListSelect,
      orderBy: {
        createdAt: "desc",
      },
    })) as IntegrationListRow[];

    const sanitized = integrations.map((integration) => {
      const parsedConfig =
        typeof integration.config === "string"
          ? getCachedConfig(integration)
          : integration.config;

      return {
        ...integration,
        config: extractIntegrationListConfig(parsedConfig),
      };
    });

    return NextResponse.json(
      { integrations: sanitized },
      { headers: { ...rateLimitHeaders(activeRateLimit), "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch integrations:");
    return errorResponse("Failed to fetch integrations", 500, rateLimitHeaders(activeRateLimit));
  }
}

// POST /api/integrations - Create a new integration
async function POST_HANDLER(request: NextRequest) {
  // Rate limiting (stricter for write operations)
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`integrations:post:${ip}`, RATE_LIMITS.write);
  if (!rateLimit.success) {
    return errorResponse("Too many requests", 429, rateLimitHeaders(rateLimit));
  }

  let activeRateLimit = rateLimit;

  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return errorResponse("Unauthorized", 401);
    }

    // Rate limiting by user (prevent IP rotation bypass)
    const userId = session.user.id || session.user.email;
    if (userId) {
      const userRateLimit = checkRateLimit(`integrations:post:user:${userId}`, RATE_LIMITS.write);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

      if (!activeRateLimit.success) {
        return errorResponse("Too many requests", 429, rateLimitHeaders(activeRateLimit));
      }
    }

    const body = await request.json();

    // Validate with Zod
    const validation = validateBody(createIntegrationSchema, body);
    if (!validation.success) {
      return errorResponse(validation.error, 400);
    }

    const { type, name, config } = validation.data;

    const integration = await prisma.integration.create({
      data: {
        type,
        name,
        config: encryptConfig(config),
        isActive: true,
        user: { connect: { email: session.user.email } }, // Assign ownership via nested connect
      },
    });

    // Don't expose sensitive config data in response
    return NextResponse.json(
      {
        integration: {
          ...integration,
          config: sanitizeConfig(config),
        },
      },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to create integration:");
    return errorResponse("Failed to create integration", 500, rateLimitHeaders(activeRateLimit));
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const POST = withErrorHandler(POST_HANDLER);
