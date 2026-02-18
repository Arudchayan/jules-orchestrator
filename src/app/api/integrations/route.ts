// Integration management API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { createIntegrationSchema, validateBody } from "@/lib/validations";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { sanitizeConfig } from "@/lib/security";

type IntegrationSummary = Awaited<ReturnType<typeof prisma.integration.findMany>>[number];

// GET /api/integrations - List all integrations
export async function GET(request: NextRequest) {
  // Rate limiting
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`integrations:get:${ip}`, RATE_LIMITS.api);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  let activeRateLimit = rateLimit;

  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limiting by user (prevent IP rotation bypass)
    const userId = session.user.id || session.user.email;
    if (userId) {
      const userRateLimit = checkRateLimit(`integrations:get:user:${userId}`, RATE_LIMITS.api);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

      if (!activeRateLimit.success) {
        return NextResponse.json(
          { error: "Too many requests" },
          { status: 429, headers: rateLimitHeaders(activeRateLimit) }
        );
      }
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        teamMemberships: {
          select: {
            teamId: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const teamIds = user.teamMemberships.map((m) => m.teamId);

    const integrations = (await prisma.integration.findMany({
      where: {
        OR: [
          { userId: user.id },
          { AND: [{ userId: null }, { teamId: null }] }, // Support legacy/public integrations
          { teamId: { in: teamIds } }, // Support team integrations
        ],
      },
      include: {
        _count: {
          select: {
            events: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })) as IntegrationSummary[];

    // Don't expose sensitive config data
    const sanitized = integrations.map((integration) => {
      return {
        ...integration,
        config: sanitizeConfig(integration.config),
      };
    });

    return NextResponse.json(
      { integrations: sanitized },
      { headers: rateLimitHeaders(activeRateLimit) }
    );
  } catch (error) {
    console.error("Failed to fetch integrations:", error);
    return NextResponse.json(
      { error: "Failed to fetch integrations" },
      { status: 500, headers: rateLimitHeaders(activeRateLimit) }
    );
  }
}

// POST /api/integrations - Create a new integration
export async function POST(request: NextRequest) {
  // Rate limiting (stricter for write operations)
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`integrations:post:${ip}`, RATE_LIMITS.write);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  let activeRateLimit = rateLimit;

  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limiting by user (prevent IP rotation bypass)
    const userId = session.user.id || session.user.email;
    if (userId) {
      const userRateLimit = checkRateLimit(`integrations:post:user:${userId}`, RATE_LIMITS.write);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

      if (!activeRateLimit.success) {
        return NextResponse.json(
          { error: "Too many requests" },
          { status: 429, headers: rateLimitHeaders(activeRateLimit) }
        );
      }
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    // Validate with Zod
    const validation = validateBody(createIntegrationSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    const { type, name, config } = validation.data;

    const integration = await prisma.integration.create({
      data: {
        type,
        name,
        config: JSON.stringify(config),
        isActive: true,
        userId: user.id, // Assign ownership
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
    console.error("Failed to create integration:", error);
    return NextResponse.json(
      { error: "Failed to create integration" },
      { status: 500, headers: rateLimitHeaders(activeRateLimit) }
    );
  }
}
