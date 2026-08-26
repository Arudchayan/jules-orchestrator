import type { WorkflowContext } from "./types";

export type ApprovalDecision = "approve" | "reject";

export type ApprovalRecord = {
  approved: boolean;
  approvedBy?: string;
  approvedAt?: string;
  note?: string;
};

export class ApprovalRequiredError extends Error {
  readonly stepId: string;
  readonly prompt: string;

  constructor(stepId: string, prompt: string) {
    super(prompt || "Operator approval required");
    this.name = "ApprovalRequiredError";
    this.stepId = stepId;
    this.prompt = prompt || "Operator approval required";
  }
}

export function applyRunApproval(params: {
  context: WorkflowContext;
  stepId: string;
  decision: ApprovalDecision;
  approvedBy: string;
  note?: string;
  now?: string;
}): {
  context: WorkflowContext;
  status: "pending" | "failed";
  error: string | null;
  output: ApprovalRecord;
} {
  const approvedAt = params.now ?? new Date().toISOString();
  const output: ApprovalRecord = {
    approved: params.decision === "approve",
    approvedBy: params.approvedBy,
    approvedAt,
    ...(params.note ? { note: params.note } : {}),
  };

  if (params.decision === "reject") {
    const { pendingApproval: _pending, ...rest } = params.context;
    return {
      context: {
        ...rest,
        approvals: {
          ...params.context.approvals,
          [params.stepId]: output,
        },
      },
      status: "failed",
      error: params.note ?? "Rejected by operator",
      output,
    };
  }

  const { pendingApproval: _pending, ...rest } = params.context;
  return {
    context: {
      ...rest,
      approvals: {
        ...params.context.approvals,
        [params.stepId]: output,
      },
      outputs: {
        ...params.context.outputs,
        [params.stepId]: output,
      },
    },
    status: "pending",
    error: null,
    output,
  };
}
