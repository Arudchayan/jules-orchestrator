import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { env } from "@/env";
import prisma from "@/lib/db";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";
import { getServerJulesClientForUser } from "@/modules/jules-bridge/server-key";
import {
  authorizeBulkCards,
  buildBulkReplyPayload,
  sendBulkMessages,
  BULK_MESSAGE_MAX_CARDS,
  BULK_MESSAGE_MAX_LENGTH,
} from "@/modules/inbox/bulk-message";

export const runtime = "nodejs";

const BulkMessageRequestSchema = z.object({
  cardIds: z.array(z.string().trim().min(1)).min(1).max(BULK_MESSAGE_MAX_CARDS),
  body: z.string().trim().min(1).max(BULK_MESSAGE_MAX_LENGTH),
});

function badRequest(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json(
    { error: message, ...extra },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

async function POST_HANDLER(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) {
    return badRequest("Unauthorized", 401);
  }

  const payload = await request.json().catch(() => null);
  const validation = BulkMessageRequestSchema.safeParse(payload);
  if (!validation.success) {
    return badRequest("Invalid bulk message payload");
  }

  const cardIds = [...new Set(validation.data.cardIds)];
  const body = validation.data.body;

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true, email: true },
  });
  if (!user) {
    return badRequest("Unauthorized", 401);
  }

  const client = await getServerJulesClientForUser(user.id);
  if (!client) {
    return badRequest("Jules client is not configured for this operator", 503);
  }

  if (env.DATABASE_URL) {
    const { deniedIds } = await authorizeBulkCards({ prisma, userId: user.id, cardIds });
    if (deniedIds.length > 0) {
      return badRequest("Not authorized for one or more sessions", 403, { deniedIds });
    }
  }

  const summary = await sendBulkMessages({ client, cardIds, body });

  let eventId: string | null = null;
  if (env.DATABASE_URL) {
    try {
      const event = await prisma.operatorEvent.create({
        data: {
          type: "bulk_reply",
          sessionId: null,
          userId: user.id,
          payload: JSON.stringify(buildBulkReplyPayload({ cardIds, body, summary })),
        },
      });
      eventId = event.id;
    } catch (error) {
      logger.warn({ err: error }, "Failed to persist bulk_reply operator event");
    }
  }

  return NextResponse.json(
    {
      ok: true,
      successCount: summary.successCount,
      failureCount: summary.failureCount,
      results: summary.results,
      eventId,
      persisted: eventId !== null,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export const POST = withErrorHandler(POST_HANDLER);
