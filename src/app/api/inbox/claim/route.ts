import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import prisma from "@/lib/db";
import { withErrorHandler } from "@/lib/api-error-handler";
import { claimInboxSession } from "@/modules/inbox/claim";

export const runtime = "nodejs";

const InboxClaimSchema = z.object({
  sessionId: z.string().trim().min(1),
});

async function POST_HANDLER(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const validation = InboxClaimSchema.safeParse(body);
  if (!validation.success) {
    return NextResponse.json({ error: "Invalid claim payload" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true, email: true },
  });

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const event = await claimInboxSession({
    prisma,
    sessionId: validation.data.sessionId,
    user,
  });

  return NextResponse.json(
    { event },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
}

export const POST = withErrorHandler(POST_HANDLER);
