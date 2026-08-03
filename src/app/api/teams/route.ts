import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import prisma from "@/lib/db";
import { withErrorHandler } from "@/lib/api-error-handler";
import type { Role, TeamsResponse } from "@/modules/shell/team-types";

export const runtime = "nodejs";

const TeamCreateSchema = z.object({
  name: z.string().trim().min(1),
  slug: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
});

function normalizeRole(role: string): Role {
  if (role === "admin" || role === "owner") return "admin";
  if (role === "viewer") return "viewer";
  return "operator";
}

async function GET_HANDLER() {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: {
      teamMemberships: {
        include: { team: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body: TeamsResponse = {
    teams: user.teamMemberships.map((membership) => ({
      id: membership.team.id,
      name: membership.team.name,
      slug: membership.team.slug,
      role: normalizeRole(membership.role),
    })),
  };

  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}

async function POST_HANDLER(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const validation = TeamCreateSchema.safeParse(body);
  if (!validation.success) {
    return NextResponse.json({ error: "Invalid team payload" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await prisma.team.findUnique({
    where: { slug: validation.data.slug },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ error: "Team slug already exists" }, { status: 409 });
  }

  const team = await prisma.team.create({
    data: {
      name: validation.data.name,
      slug: validation.data.slug,
      members: {
        create: {
          userId: user.id,
          role: "admin",
        },
      },
    },
  });

  return NextResponse.json(
    {
      team: {
        id: team.id,
        name: team.name,
        slug: team.slug,
        role: "admin" satisfies Role,
      },
    },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
}

export const GET = withErrorHandler(GET_HANDLER);

export const POST = withErrorHandler(POST_HANDLER);
