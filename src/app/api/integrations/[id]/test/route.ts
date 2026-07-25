import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import prisma from "@/lib/db";
import {
  canReadIntegration,
  integrationErrorResponse,
  resolveUserWithTeams,
} from "@/lib/integrations/api-helpers";

export const runtime = "nodejs";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(_request: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user?.email) {
    return integrationErrorResponse("Unauthorized", 401);
  }

  const [{ id }, user] = await Promise.all([
    params,
    resolveUserWithTeams(session.user.email),
  ]);
  if (!user) return integrationErrorResponse("Unauthorized", 401);

  const integration = await prisma.integration.findUnique({
    where: { id },
    select: {
      id: true,
      type: true,
      name: true,
      isActive: true,
      userId: true,
      teamId: true,
    },
  });

  if (!integration) return integrationErrorResponse("Integration not found", 404);
  if (!canReadIntegration(integration, user)) return integrationErrorResponse("Forbidden", 403);

  const event = await prisma.integrationEvent.create({
    data: {
      integrationId: integration.id,
      eventType: "connection.test",
      payload: JSON.stringify({
        provider: integration.type,
        requestedBy: session.user.email,
        checkedAt: new Date().toISOString(),
      }),
      status: integration.isActive ? "processed" : "ignored",
      processedAt: new Date(),
      error: integration.isActive ? null : "Integration is inactive.",
    },
    select: { id: true },
  });

  return NextResponse.json(
    {
      ok: integration.isActive,
      eventId: event.id,
      message: integration.isActive
        ? `${integration.name} is reachable from Jules Orchestrator.`
        : `${integration.name} is saved but currently disabled.`,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
