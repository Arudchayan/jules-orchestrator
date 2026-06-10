import { NextResponse } from "next/server";

import prisma from "@/lib/db";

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
  teamMemberships: { teamId: string }[];
};

export async function resolveUserWithTeams(
  email: string,
): Promise<UserWithTeams | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      teamMemberships: {
        select: { teamId: true },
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
  const teamIds = user.teamMemberships.map((membership) => membership.teamId);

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
