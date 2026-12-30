import { describe, expect, it } from "vitest";

import { parseWorkflowContext } from "./context-parser";

describe("parseWorkflowContext", () => {
  it("parses valid context and preserves unknown top-level keys", () => {
    const parsed = parseWorkflowContext(
      JSON.stringify({
        variables: { flag: "yes" },
        sessions: { step1: { id: "session-1" } },
        outputs: { step1: { result: true } },
        errors: ["first", 42, "second"],
        telemetry: { triggerFingerprint: "fp-1" },
        retryOfRunId: "run-0",
        customKey: { any: true },
        approvals: {
          prior: { approved: true, approvedBy: "ops@example.com" },
          malformed: { approved: "yes" },
        },
        pendingApproval: { stepId: "gate", message: "Continue?" },
      }),
    ) as Record<string, unknown>;

    expect(parsed.variables).toEqual({ flag: "yes" });
    expect(parsed.sessions).toEqual({ step1: { id: "session-1" } });
    expect(parsed.outputs).toEqual({ step1: { result: true } });
    expect(parsed.errors).toEqual(["first", "second"]);
    expect(parsed.telemetry).toEqual({ triggerFingerprint: "fp-1" });
    expect(parsed.retryOfRunId).toBe("run-0");
    expect(parsed.customKey).toEqual({ any: true });
    expect(parsed.approvals).toEqual({
      prior: {
        approved: true,
        approvedBy: "ops@example.com",
        approvedAt: undefined,
        note: undefined,
      },
    });
    expect(parsed.pendingApproval).toEqual({
      stepId: "gate",
      message: "Continue?",
      requestedAt: "1970-01-01T00:00:00.000Z",
    });
  });

  it("returns empty context for missing or invalid raw JSON", () => {
    for (const raw of [null, undefined, "", "not json", "[]", "null", "42"]) {
      const parsed = parseWorkflowContext(raw);
      expect(parsed).toEqual({ variables: {}, sessions: {}, outputs: {}, errors: [] });
      expect(parsed).not.toHaveProperty("approvals");
      expect(parsed).not.toHaveProperty("pendingApproval");
    }
  });

  it("drops malformed containers and approval entries instead of leaking them", () => {
    const parsed = parseWorkflowContext(
      JSON.stringify({
        variables: "bad",
        sessions: [],
        outputs: null,
        errors: "bad",
        approvals: "bad",
        pendingApproval: 123,
        telemetry: { triggerFingerprint: "fp-1" },
      }),
    ) as Record<string, unknown>;

    expect(parsed).toEqual({
      variables: {},
      sessions: {},
      outputs: {},
      errors: [],
      telemetry: { triggerFingerprint: "fp-1" },
    });
    expect(parsed).not.toHaveProperty("approvals");
    expect(parsed).not.toHaveProperty("pendingApproval");
  });

  it("validates approval entries and pending approval fields", () => {
    const parsed = parseWorkflowContext(
      JSON.stringify({
        approvals: {
          valid: {
            approved: false,
            approvedBy: "ops@example.com",
            approvedAt: "2026-07-25T07:00:00.000Z",
            note: "no",
            extra: "drop",
          },
          badString: "nope",
          badArray: [],
          badBool: { approved: 1 },
          badMissing: { approvedBy: "x" },
        },
        pendingApproval: {
          stepId: "gate",
          message: "Continue?",
          requestedAt: "2026-07-25T07:00:00.000Z",
          extra: "drop",
        },
      }),
    ) as Record<string, unknown>;

    expect(parsed.approvals).toEqual({
      valid: {
        approved: false,
        approvedBy: "ops@example.com",
        approvedAt: "2026-07-25T07:00:00.000Z",
        note: "no",
      },
    });
    expect(parsed.pendingApproval).toEqual({
      stepId: "gate",
      message: "Continue?",
      requestedAt: "2026-07-25T07:00:00.000Z",
    });

    const invalidPending = parseWorkflowContext(
      JSON.stringify({ pendingApproval: { stepId: 42, message: null } }),
    ) as Record<string, unknown>;
    expect(invalidPending).not.toHaveProperty("pendingApproval");
  });
});
