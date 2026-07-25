import { NextResponse } from "next/server";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import type { NextRequest } from "next/server";

import prisma from "@/lib/db";
import { checkRateLimit, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";

export function integrationErrorResponse(
  message: string,
  status: number,
  headers?: HeadersInit,
) {
  return NextResponse.json({ error: message }, { status, headers });
}

export type UserWithTeams = {
  id: string;
  email: string;
  teamMemberships: { teamId: string; role: string }[];
};

export async function resolveUserWithTeams(
  email: string,
): Promise<UserWithTeams | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      teamMemberships: {
        select: { teamId: true, role: true },
      },
    },
  });

  return user as UserWithTeams | null;
}

export function integrationListAccessWhere(user: UserWithTeams) {
  const teamIds = user.teamMemberships.map((membership) => membership.teamId);

  return {
    OR: [
      { userId: user.id },
      { AND: [{ userId: null }, { teamId: null }] },
      { teamId: { in: teamIds } },
    ],
  };
}

export function integrationWriteAccessWhere(user: UserWithTeams) {
  const teamIds = user.teamMemberships
    .filter((membership) => membership.role === "admin" || membership.role === "operator")
    .map((membership) => membership.teamId);

  return {
    OR: [
      { userId: user.id },
      { teamId: { in: teamIds } },
    ],
  };
}

export function canReadIntegration(
  integration: { userId: string | null; teamId: string | null },
  user: UserWithTeams,
): boolean {
  if (integration.userId === user.id) return true;
  if (
    integration.teamId &&
    user.teamMemberships.some((membership) => membership.teamId === integration.teamId)
  ) {
    return true;
  }
  return !integration.userId && !integration.teamId;
}

type RateLimitResult = ReturnType<typeof checkRateLimit>;

export function checkIntegrationIpRateLimit(
  ip: string,
  operation: string,
  limit = RATE_LIMITS.write,
): { rateLimit: RateLimitResult; error?: ReturnType<typeof integrationErrorResponse> } {
  const rateLimit = checkRateLimit(`integrations:${operation}:${ip}`, limit);
  if (!rateLimit.success) {
    return {
      rateLimit,
      error: integrationErrorResponse("Too many requests", 429, rateLimitHeaders(rateLimit)),
    };
  }
  return { rateLimit };
}

export function checkIntegrationUserWriteRateLimit(
  userKey: string,
  operation: string,
): ReturnType<typeof integrationErrorResponse> | null {
  const limit = checkRateLimit(`integrations:${operation}:user:${userKey}`, RATE_LIMITS.write);
  if (!limit.success) {
    return integrationErrorResponse("Too many requests", 429, rateLimitHeaders(limit));
  }
  return null;
}
