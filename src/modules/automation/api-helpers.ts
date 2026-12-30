import { auth } from "@/auth";
import { NextResponse } from "next/server";

import prisma from "@/lib/db";
import type { AutomationWorkflowStepInputContract } from "@/modules/contracts/automation";

export type AutomationUserWithTeams = {
  id: string;
  email: string;
  teamMemberships: { teamId: string; role: string }[];
};

export type WorkflowStepRow = {
  id: string;
  type: string;
  name: string | null;
  config: string;
  order: number;
  nextStepId: string | null;
  conditionTrueStepId: string | null;
  conditionFalseStepId: string | null;
  parallelGroupId: string | null;
  waitForAll: boolean;
};

export type WorkflowRow = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  userId: string | null;
  teamId: string | null;
  steps?: WorkflowStepRow[];
};

export type WorkflowRunRow = {
  id: string;
  workflowId: string;
  status: string;
  startedAt: Date;
  completedAt: Date | null;
  error: string | null;
  context: string | null;
  triggeredBy: string | null;
  triggerData: string | null;
  workflow?: { id: string; name: string };
};

export function automationErrorResponse(
  message: string,
  status: number,
  headers?: HeadersInit,
) {
  return NextResponse.json({ error: message }, { status, headers });
}

export const workflowInclude = {
  steps: {
    orderBy: { order: "asc" as const },
  },
};

export async function resolveWorkflowOwnershipError(id: string) {
  const existing = await prisma.workflow.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return automationErrorResponse("Workflow not found", 404);
  return automationErrorResponse("Forbidden", 403);
}

export type ResolvedRequestUserResult =
  | { user: AutomationUserWithTeams; error: null; email: string }
  | { user: null; error: NextResponse; email: string | null };

export async function resolveRequestUser(): Promise<ResolvedRequestUserResult> {
  const session = await auth();
  if (!session?.user?.email) {
    return { user: null, error: automationErrorResponse("Unauthorized", 401), email: null };
  }

  const user = await resolveAutomationUserWithTeams(session.user.email);
  if (!user) {
    return { user: null, error: automationErrorResponse("Unauthorized", 401), email: session.user.email };
  }

  return { user, error: null, email: session.user.email };
}

export async function resolveAutomationUserWithTeams(
  email: string,
): Promise<AutomationUserWithTeams | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      teamMemberships: {
        select: { teamId: true, role: true },
      },
    },
  });

  return user as AutomationUserWithTeams | null;
}

export function workflowListAccessWhere(user: AutomationUserWithTeams) {
  const teamIds = user.teamMemberships.map((membership) => membership.teamId);

  return {
    OR: [
      { userId: user.id },
      { AND: [{ userId: null }, { teamId: null }] },
      { teamId: { in: teamIds } },
    ],
  };
}

export function workflowWriteAccessWhere(user: AutomationUserWithTeams) {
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

export function workflowRunListAccessWhere(user: AutomationUserWithTeams) {
  return {
    workflow: workflowListAccessWhere(user),
  };
}

export function canReadWorkflow(
  workflow: { userId: string | null; teamId: string | null },
  user: AutomationUserWithTeams,
): boolean {
  if (workflow.userId === user.id) return true;
  if (
    workflow.teamId &&
    user.teamMemberships.some((membership) => membership.teamId === workflow.teamId)
  ) {
    return true;
  }
  return !workflow.userId && !workflow.teamId;
}

export function parseJsonObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function stringifyJsonObject(value: Record<string, unknown> | undefined, label: string): string {
  try {
    return JSON.stringify(value ?? {});
  } catch {
    throw new Error(`${label} is not JSON-serializable`);
  }
}

function stableJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableJsonValue);
  if (typeof value !== "object" || value === null) return value;

  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) {
    sorted[key] = stableJsonValue((value as Record<string, unknown>)[key]);
  }
  return sorted;
}

export function stableStringifyJson(value: Record<string, unknown>): string {
  return JSON.stringify(stableJsonValue(value));
}

export function buildWorkflowRunTriggerData({
  payload,
  idempotencyKey,
}: {
  payload: Record<string, unknown>;
  idempotencyKey?: string;
}) {
  const triggerFingerprint = idempotencyKey ?? stableStringifyJson(payload);
  return {
    payload,
    triggerFingerprint,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  };
}

export type WorkflowStepCreateDataInput = Omit<AutomationWorkflowStepInputContract, "type"> & {
  type: string;
};

export function buildWorkflowStepCreateData(
  step: WorkflowStepCreateDataInput,
  index: number,
) {
  return {
    id: step.id,
    type: step.type,
    name: step.name ?? null,
    config: stringifyJsonObject(step.config, `Workflow step ${step.id ?? index} config`),
    order: step.order ?? index,
    nextStepId: step.nextStepId ?? null,
    conditionTrueStepId: step.conditionTrueStepId ?? null,
    conditionFalseStepId: step.conditionFalseStepId ?? null,
    parallelGroupId: step.parallelGroupId ?? null,
    waitForAll: step.waitForAll ?? false,
  };
}

export function serializeWorkflow(workflow: WorkflowRow) {
  return {
    id: workflow.id,
    name: workflow.name,
    description: workflow.description,
    isActive: workflow.isActive,
    createdAt: workflow.createdAt.toISOString(),
    updatedAt: workflow.updatedAt.toISOString(),
    userId: workflow.userId,
    teamId: workflow.teamId,
    steps: (workflow.steps ?? []).map((step) => ({
      id: step.id,
      type: step.type,
      name: step.name,
      config: parseJsonObject(step.config),
      order: step.order,
      nextStepId: step.nextStepId,
      conditionTrueStepId: step.conditionTrueStepId,
      conditionFalseStepId: step.conditionFalseStepId,
      parallelGroupId: step.parallelGroupId,
      waitForAll: step.waitForAll,
    })),
  };
}

export function serializeWorkflowRun(run: WorkflowRunRow) {
  return {
    id: run.id,
    workflowId: run.workflowId,
    workflow: run.workflow,
    status: run.status,
    startedAt: run.startedAt.toISOString(),
    completedAt: run.completedAt?.toISOString() ?? null,
    error: run.error,
    context: parseJsonObject(run.context),
    triggeredBy: run.triggeredBy,
    triggerData: parseJsonObject(run.triggerData),
  };
}
