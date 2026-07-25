import { NextResponse } from "next/server";

import { auth } from "@/auth";
import prisma from "@/lib/db";
import { withErrorHandler } from "@/lib/api-error-handler";

export const runtime = "nodejs";

function serializeDate(value: Date): string {
  return value.toISOString();
}

async function GET_HANDLER() {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [activityLogs, operatorEvents] = await Promise.all([
    prisma.activityLog.findMany({
      where: {
        OR: [{ userId: user.id }, { userId: null }],
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        type: true,
        action: true,
        entityType: true,
        entityId: true,
        metadata: true,
        userId: true,
        sessionId: true,
        createdAt: true,
      },
    }),
    prisma.operatorEvent.findMany({
      where: {
        OR: [{ userId: user.id }, { userId: null }],
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        userId: true,
        type: true,
        sessionId: true,
        payload: true,
        createdAt: true,
      },
    }),
  ]);

  return NextResponse.json(
    {
      activityLogs: activityLogs.map((log) => ({
        ...log,
        createdAt: serializeDate(log.createdAt),
      })),
      operatorEvents: operatorEvents.map((event) => ({
        ...event,
        createdAt: serializeDate(event.createdAt),
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export const GET = withErrorHandler(GET_HANDLER);
