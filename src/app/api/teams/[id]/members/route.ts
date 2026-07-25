import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import prisma from "@/lib/db";
import { withErrorHandler } from "@/lib/api-error-handler";
import type { Role, TeamMemberSummary } from "@/modules/shell/team-types";

export const runtime = "nodejs";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const TeamMemberPatchSchema = z.object({
  email: z.string().trim().email(),
  role: z.enum(["admin", "operator", "viewer"]).default("operator"),
});

function normalizeRole(role: string): Role {
  if (role === "admin" || role === "owner") return "admin";
  if (role === "viewer") return "viewer";
  return "operator";
}

function serializeMember(member: {
  id: string;
  role: string;
  createdAt: Date;
  user: { id: string; email: string; name: string | null };
}): TeamMemberSummary {
  return {
    id: member.id,
    role: normalizeRole(member.role),
    createdAt: member.createdAt.toISOString(),
    user: member.user,
  };
}

async function resolveMembership(teamId: string) {
  const session = await auth();
  if (!session?.user?.email) {
    return { membership: null, error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const membership = await prisma.teamMember.findFirst({
    where: {
      teamId,
      user: { email: session.user.email },
    },
    include: { user: { select: { id: true, email: true, name: true } } },
  });

  if (!membership) {
    return { membership: null, error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }

  return { membership, error: null };
}

async function GET_HANDLER(_request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const { error } = await resolveMembership(id);
  if (error) return error;

  const members = await prisma.teamMember.findMany({
    where: { teamId: id },
    include: { user: { select: { id: true, email: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(
    { members: members.map(serializeMember) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

async function PATCH_HANDLER(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const { membership, error } = await resolveMembership(id);
  if (error) return error;

  if (!membership || normalizeRole(membership.role) !== "admin") {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const validation = TeamMemberPatchSchema.safeParse(body);
  if (!validation.success) {
    return NextResponse.json({ error: "Invalid member payload" }, { status: 400 });
  }

  const targetUser = await prisma.user.findUnique({
    where: { email: validation.data.email },
    select: { id: true },
  });

  if (!targetUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const [memberCount, existingMember] = await Promise.all([
    prisma.teamMember.count({ where: { teamId: id } }),
    prisma.teamMember.findUnique({
      where: {
        userId_teamId: {
          userId: targetUser.id,
          teamId: id,
        },
      },
      select: { id: true },
    }),
  ]);

  if (!existingMember && memberCount >= 20) {
    return NextResponse.json({ error: "Teams are limited to 20 members" }, { status: 409 });
  }

  const member = await prisma.teamMember.upsert({
    where: {
      userId_teamId: {
        userId: targetUser.id,
        teamId: id,
      },
    },
    create: {
      userId: targetUser.id,
      teamId: id,
      role: validation.data.role,
    },
    update: {
      role: validation.data.role,
    },
    include: { user: { select: { id: true, email: true, name: true } } },
  });

  return NextResponse.json(
    { member: serializeMember(member) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export const GET = withErrorHandler(GET_HANDLER);

export const PATCH = withErrorHandler(PATCH_HANDLER);
