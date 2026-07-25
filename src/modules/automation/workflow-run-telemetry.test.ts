import { describe, expect, it } from "vitest";

import { buildWorkflowRunTelemetryJoin } from "./workflow-run-telemetry";

describe("buildWorkflowRunTelemetryJoin", () => {
  it("joins workflow runs to Jules sessions and operator event types", () => {
    expect(
      buildWorkflowRunTelemetryJoin({
        run: { id: "run-1", workflowId: "workflow-1", status: "completed" },
        sessions: [
          {
            id: "session-row-1",
            julesSessionId: "jules-1",
            state: "COMPLETED",
            workflowRunId: "run-1",
            prUrl: "https://github.com/acme/repo/pull/7",
          },
          {
            id: "session-row-2",
            julesSessionId: "jules-2",
            state: "FAILED",
            workflowRunId: "run-other",
          },
        ],
        operatorEvents: [
          { type: "session_opened", sessionId: "session-row-1" },
          { type: "inbox_view", sessionId: "session-row-2" },
        ],
      }),
    ).toEqual({
      runId: "run-1",
      workflowId: "workflow-1",
      status: "completed",
      sessionIds: ["jules-1"],
      sessionStates: ["COMPLETED"],
      pullRequestUrls: ["https://github.com/acme/repo/pull/7"],
      operatorEventTypes: ["session_opened"],
    });
  });
});
