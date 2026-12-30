import { describe, expect, it } from "vitest";

import { formatDate, serializeRunWithDetails, statusVariant } from "./run-view-model";

describe("automation run view model", () => {
  it("serializes dates and derives errors and links", () => {
    const result = serializeRunWithDetails({
      id: "run-1",
      workflowId: "workflow-1",
      status: "completed",
      startedAt: new Date("2026-07-25T06:00:00.000Z"),
      completedAt: new Date("2026-07-25T06:05:00.000Z"),
      error: "Step failed",
      context: JSON.stringify({
        links: [{ label: "PR", href: "https://github.com/acme/app/pull/12", source: "step" }],
      }),
      triggeredBy: "manual",
      triggerData: null,
      workflow: { id: "workflow-1", name: "Triage" },
      steps: [
        {
          id: "step-1",
          stepId: "create_session",
          status: "success",
          startedAt: new Date("2026-07-25T06:01:00.000Z"),
          completedAt: null,
          output: null,
          error: null,
          attemptNumber: 1,
          step: { id: "create_session", type: "create_session", name: "Create", order: 0 },
        },
      ],
      sessions: [
        {
          id: "session-1",
          julesSessionId: "jules-1",
          title: "Fix tests",
          state: "IN_PROGRESS",
          prUrl: null,
        },
      ],
    });

    expect(result.startedAt).toBe("2026-07-25T06:00:00.000Z");
    expect(result.completedAt).toBe("2026-07-25T06:05:00.000Z");
    expect(result.steps[0]).toMatchObject({
      startedAt: "2026-07-25T06:01:00.000Z",
      completedAt: null,
    });
    expect(result.errors).toContain("Step failed");
    expect(result.links.length).toBeGreaterThan(0);
  });

  it("formats null and non-null dates", () => {
    expect(formatDate(null)).toBe("Not completed");
    expect(formatDate("2026-07-25T06:00:00.000Z")).not.toBe("Not completed");
  });

  it("maps statuses to badge variants", () => {
    expect(statusVariant("completed")).toBe("default");
    expect(statusVariant("success")).toBe("default");
    expect(statusVariant("failed")).toBe("destructive");
    expect(statusVariant("cancelled")).toBe("outline");
    expect(statusVariant("skipped")).toBe("outline");
    expect(statusVariant("paused")).toBe("outline");
    expect(statusVariant("waiting_approval")).toBe("outline");
    expect(statusVariant("running")).toBe("secondary");
  });
});
