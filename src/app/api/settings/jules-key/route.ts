import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/api-error-handler";
import prisma from "@/lib/db";
import { setServerJulesApiKeyForUser } from "@/modules/jules-bridge/server-key";

export const runtime = "nodejs";

const JulesKeySchema = z.object({
  apiKey: z.string().trim().min(1),
});

async function resolveUser() {
  const session = await auth();
  if (!session?.user?.email) {
    return { user: null, error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
  if (!user) {
    return { user: null, error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  return { user, error: null };
}

async function GET_HANDLER() {
  const { user, error } = await resolveUser();
  if (error) return error;

  const key = await prisma.userJulesKey.findUnique({
    where: { userId: user.id },
    select: { updatedAt: true },
  });

  return NextResponse.json(
    { configured: Boolean(key), updatedAt: key?.updatedAt.toISOString() ?? null },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

async function PUT_HANDLER(request: NextRequest) {
  const { user, error } = await resolveUser();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const validation = JulesKeySchema.safeParse(body);
  if (!validation.success) {
    return NextResponse.json({ error: "Invalid Jules key payload" }, { status: 400 });
  }

  await setServerJulesApiKeyForUser(prisma, {
    userId: user.id,
    apiKey: validation.data.apiKey,
  });

  return NextResponse.json(
    { configured: true },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export const GET = withErrorHandler(GET_HANDLER);

export const PUT = withErrorHandler(PUT_HANDLER);
