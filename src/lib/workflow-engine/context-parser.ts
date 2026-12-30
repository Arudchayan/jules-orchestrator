import { parseJsonObject } from "@/modules/automation/api-helpers";

import type {
  WorkflowApprovalState,
  WorkflowContext,
  WorkflowPendingApproval,
} from "./types";

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function asApprovalMap(value: unknown): Record<string, WorkflowApprovalState> | undefined {
  const record = asRecord(value);
  const entries = Object.entries(record).flatMap(([stepId, raw]) => {
    const approval = asRecord(raw);
    if (typeof approval.approved !== "boolean") return [];
    return [[
      stepId,
      {
        approved: approval.approved,
        approvedBy: typeof approval.approvedBy === "string" ? approval.approvedBy : undefined,
        approvedAt: typeof approval.approvedAt === "string" ? approval.approvedAt : undefined,
        note: typeof approval.note === "string" ? approval.note : undefined,
      } satisfies WorkflowApprovalState,
    ] as const];
  });
  if (entries.length === 0) return undefined;
  return Object.fromEntries(entries);
}

function asPendingApproval(value: unknown): WorkflowPendingApproval | undefined {
  const record = asRecord(value);
  if (typeof record.stepId !== "string" || typeof record.message !== "string") {
    return undefined;
  }
  return {
    stepId: record.stepId,
    message: record.message,
    requestedAt:
      typeof record.requestedAt === "string" ? record.requestedAt : new Date(0).toISOString(),
  };
}

export function parseWorkflowContext(raw: string | null | undefined): WorkflowContext {
  const parsed = parseJsonObject(raw);
  const approvals = asApprovalMap(parsed.approvals);
  const pendingApproval = asPendingApproval(parsed.pendingApproval);
  const {
    approvals: _approvals,
    pendingApproval: _pendingApproval,
    ...rest
  } = parsed;

  return {
    ...rest,
    variables: asRecord(parsed.variables),
    sessions: asRecord(parsed.sessions) as WorkflowContext["sessions"],
    outputs: asRecord(parsed.outputs),
    errors: asStringArray(parsed.errors),
    ...(approvals ? { approvals } : {}),
    ...(pendingApproval ? { pendingApproval } : {}),
  };
}
