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

  if (session.user.id === "e2e-bypass-user") {
    return NextResponse.json(
      {
        configured: false,
        activityLogs: [],
        operatorEvents: [],
        workflowRuns: [],
        integrationEvents: [],
        webhookInvocations: [],
        message: "Audit persistence is not available in local E2E bypass mode.",
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: {
      id: true,
      teamMemberships: { select: { teamId: true, role: true } },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = user.teamMemberships.some((membership) => membership.role === "admin");
  const teamIds = user.teamMemberships.map((membership) => membership.teamId);
  const activityLogWhere = isAdmin ? { OR: [{ userId: user.id }, { userId: null }] } : { userId: user.id };
  const operatorEventWhere = isAdmin ? { OR: [{ userId: user.id }, { userId: null }] } : { userId: user.id };
  const workflowWhere = isAdmin
    ? {
        OR: [
          { userId: user.id },
          { teamId: { in: teamIds } },
          { AND: [{ userId: null }, { teamId: null }] },
        ],
      }
    : {
        OR: [{ userId: user.id }, { teamId: { in: teamIds } }],
      };
  const webhookWhere = isAdmin
    ? { OR: [{ userId: user.id }, { userId: null }] }
    : { userId: user.id };
  const [activityLogs, operatorEvents, workflowRuns, integrationEvents, webhookInvocations] = await Promise.all([
    prisma.activityLog.findMany({
      where: activityLogWhere,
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
      where: operatorEventWhere,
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
    prisma.workflowRun.findMany({
      where: {
        workflow: workflowWhere,
      },
      orderBy: { startedAt: "desc" },
      take: 50,
      select: {
        id: true,
        status: true,
        workflowId: true,
        triggeredBy: true,
        startedAt: true,
        completedAt: true,
        error: true,
        workflow: { select: { name: true } },
      },
    }),
    prisma.integrationEvent.findMany({
      where: {
        integration: {
          OR: [{ userId: user.id }, { teamId: { in: teamIds } }],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        eventType: true,
        status: true,
        sessionId: true,
        workflowRunId: true,
        createdAt: true,
        integration: { select: { id: true, name: true, type: true } },
      },
    }),
    prisma.webhookInvocation.findMany({
      where: {
        webhook: webhookWhere,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        source: true,
        status: true,
        response: true,
        createdAt: true,
        webhook: { select: { id: true, name: true } },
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
      workflowRuns: workflowRuns.map((run) => ({
        ...run,
        startedAt: serializeDate(run.startedAt),
        completedAt: run.completedAt ? serializeDate(run.completedAt) : null,
      })),
      integrationEvents: integrationEvents.map((event) => ({
        ...event,
        createdAt: serializeDate(event.createdAt),
      })),
      webhookInvocations: webhookInvocations.map((invocation) => ({
        ...invocation,
        createdAt: serializeDate(invocation.createdAt),
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export const GET = withErrorHandler(GET_HANDLER);
