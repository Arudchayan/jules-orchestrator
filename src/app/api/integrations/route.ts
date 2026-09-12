// Integration management API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { createIntegrationSchema, validateBody } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { encryptConfig, sanitizeConfig, getCachedConfig } from "@/lib/security";
import { withErrorHandler } from "@/lib/api-error-handler";
import {
  integrationErrorResponse,
  integrationListAccessWhere,
  resolveUserWithTeams,
} from "@/lib/integrations/api-helpers";
import { logger } from "@/lib/logger";
import { isE2EAuthBypassEnabled } from "@/lib/auth-bypass";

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

/**
 * Apply IP-based rate limiting. Returns the rate limit result or an error response.
 */
function checkIpRateLimit(
  request: NextRequest,
): { rateLimit: ReturnType<typeof checkRateLimit>; error?: never } | { rateLimit: ReturnType<typeof checkRateLimit>; error: Response } {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`integrations:get:${ip}`, RATE_LIMITS.api);
  if (!rateLimit.success) {
    return { rateLimit, error: integrationErrorResponse("Too many requests", 429, rateLimitHeaders(rateLimit)) };
  }
  return { rateLimit };
}

function isE2EBypassMode(session: Awaited<ReturnType<typeof auth>>): boolean {
  return Boolean(
    session?.user?.id === "e2e-bypass-user" ||
      (isE2EAuthBypassEnabled() && !session?.user?.email),
  );
}

/**
 * Compute the active rate limit considering the session user.
 * Combines the IP-based base limit with user-specific limiting when a user is present.
 */
function resolveActiveRateLimit(
  session: Awaited<ReturnType<typeof auth>>,
  baseLimit: ReturnType<typeof checkRateLimit>,
): { activeLimit: ReturnType<typeof checkRateLimit>; error?: never } | { activeLimit: ReturnType<typeof checkRateLimit>; error: Response } {
  const userId = session?.user?.id || session?.user?.email;
  if (!userId) return { activeLimit: baseLimit };

  const userLimit = checkRateLimit(`integrations:get:user:${userId}`, RATE_LIMITS.api);
  const combined = combineRateLimits(baseLimit, userLimit);
  if (!combined.success) {
    return { activeLimit: combined, error: integrationErrorResponse("Too many requests", 429, rateLimitHeaders(combined)) };
  }
  return { activeLimit: combined };
}

/**
 * Resolve authenticated user from session. Returns user with team memberships or an error response.
 */
async function resolveRequestUser(
  session: Awaited<ReturnType<typeof auth>>,
): Promise<
  | { user: { id: string; email: string; teamMemberships: { teamId: string; role: string }[] }; error?: never }
  | { user: null; error: Response }
> {
  if (isE2EBypassMode(session)) {
    return { user: null, error: NextResponse.json({ integrations: [] }, { headers: {} }) };
  }

  if (!session?.user?.email) {
    return { user: null, error: integrationErrorResponse("Unauthorized", 401) };
  }

  const user = await resolveUserWithTeams(session.user.email);

  if (!user) {
    return { user: null, error: integrationErrorResponse("Unauthorized", 401) };
  }

  return { user };
}

// GET /api/integrations - List all integrations
async function GET_HANDLER(request: NextRequest) {
  const rateLimitResult = checkIpRateLimit(request);
  if (rateLimitResult.error) return rateLimitResult.error;

  let rateResult: { activeLimit: ReturnType<typeof checkRateLimit>; error?: never } | { activeLimit: ReturnType<typeof checkRateLimit>; error: Response } | undefined;

  try {
    const session = await auth();

    rateResult = resolveActiveRateLimit(session, rateLimitResult.rateLimit);
    if (rateResult.error) return rateResult.error;

    const userResult = await resolveRequestUser(session);
    if (userResult.error) return userResult.error;
    const user = userResult.user;

    const integrations = (await prisma.integration.findMany({
      where: integrationListAccessWhere(user),
      select: integrationListSelect,
      orderBy: {
        createdAt: "desc",
      },
    })) as IntegrationListRow[];

    const sanitized = integrations.map((integration) => {
      try {
        const parsedConfig =
          typeof integration.config === "string"
            ? getCachedConfig(integration)
            : integration.config;

        // getCachedConfig falls back to the raw string when decryption fails;
        // a lingering enc:v1: payload means this row is corrupt — isolate it.
        if (
          typeof integration.config === "string" &&
          integration.config.startsWith("enc:v1:") &&
          typeof parsedConfig === "string"
        ) {
          logger.warn({ integrationId: integration.id }, "Skipping undecryptable integration config");
          return {
            ...integration,
            config: {},
            decryptError: true,
          };
        }

        return {
          ...integration,
          config: extractIntegrationListConfig(parsedConfig),
        };
      } catch (error) {
        logger.warn({ err: error, integrationId: integration.id }, "Skipping undecryptable integration config");
        return {
          ...integration,
          config: {},
          decryptError: true,
        };
      }
    });

    return NextResponse.json(
      { integrations: sanitized },
      { headers: { ...rateLimitHeaders(rateResult.activeLimit), "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch integrations:");
    const headers = rateResult ? rateLimitHeaders(rateResult.activeLimit) : rateLimitHeaders(rateLimitResult.rateLimit);
    return integrationErrorResponse("Failed to fetch integrations", 500, headers);
  }
}

// POST /api/integrations - Create a new integration
async function POST_HANDLER(request: NextRequest) {
  // Rate limiting (stricter for write operations)
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`integrations:post:${ip}`, RATE_LIMITS.write);
  if (!rateLimit.success) {
    return integrationErrorResponse("Too many requests", 429, rateLimitHeaders(rateLimit));
  }

  let activeRateLimit = rateLimit;

  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return integrationErrorResponse("Unauthorized", 401);
    }

    if (isE2EBypassMode(session)) {
      return integrationErrorResponse("Integrations require a real account in E2E bypass mode", 400);
    }

    // Rate limiting by user (prevent IP rotation bypass)
    const userId = session.user.id || session.user.email;
    if (userId) {
      const userRateLimit = checkRateLimit(`integrations:post:user:${userId}`, RATE_LIMITS.write);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

      if (!activeRateLimit.success) {
        return integrationErrorResponse("Too many requests", 429, rateLimitHeaders(activeRateLimit));
      }
    }

    const body = await request.json();

    // Validate with Zod
    const validation = validateBody(createIntegrationSchema, body);
    if (!validation.success) {
      return integrationErrorResponse(validation.error, 400);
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
    return integrationErrorResponse("Failed to create integration", 500, rateLimitHeaders(activeRateLimit));
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const POST = withErrorHandler(POST_HANDLER);
