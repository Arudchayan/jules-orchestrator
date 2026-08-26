import { describe, expect, it } from "vitest";

import { applyRunApproval } from "./approval";
import type { WorkflowContext } from "./types";

function baseContext(): WorkflowContext {
  return {
    variables: { workflowId: "wf-1" },
    sessions: {},
    outputs: {},
    errors: [],
    pendingApproval: {
      stepId: "gate",
      message: "Continue?",
      requestedAt: "2026-07-25T07:00:00.000Z",
    },
  };
}

describe("applyRunApproval", () => {
  it("records an approval and clears the pending gate so the run can resume", () => {
    const result = applyRunApproval({
      context: baseContext(),
      stepId: "gate",
      decision: "approve",
      approvedBy: "ops@example.com",
      now: "2026-07-25T08:00:00.000Z",
    });

    expect(result.status).toBe("pending");
    expect(result.error).toBeNull();
    expect(result.context.pendingApproval).toBeUndefined();
    expect(result.context.approvals?.gate).toEqual({
      approved: true,
      approvedBy: "ops@example.com",
      approvedAt: "2026-07-25T08:00:00.000Z",
    });
    expect(result.context.outputs.gate).toEqual(result.context.approvals?.gate);
  });

  it("records a rejection as a failed run outcome", () => {
    const result = applyRunApproval({
      context: baseContext(),
      stepId: "gate",
      decision: "reject",
      approvedBy: "ops@example.com",
      note: "Unsafe change",
      now: "2026-07-25T08:00:00.000Z",
    });

    expect(result.status).toBe("failed");
    expect(result.error).toBe("Unsafe change");
    expect(result.context.pendingApproval).toBeUndefined();
    expect(result.context.approvals?.gate?.approved).toBe(false);
    expect(result.context.outputs.gate).toBeUndefined();
  });
});
