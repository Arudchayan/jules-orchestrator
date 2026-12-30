import { describe, expect, it } from "vitest";

import {
  buildWorkflowStepCreateData,
  buildWorkflowRunTriggerData,
  canReadWorkflow,
  serializeWorkflow,
  serializeWorkflowRun,
  workflowListAccessWhere,
  workflowWriteAccessWhere,
} from "./api-helpers";

const user = {
  id: "user-1",
  email: "operator@example.com",
  teamMemberships: [{ teamId: "team-1", role: "operator" }],
};

const viewer = {
  id: "viewer-1",
  email: "viewer@example.com",
  teamMemberships: [{ teamId: "team-1", role: "viewer" }],
};

describe("automation api helpers", () => {
  it("builds read and write ownership filters", () => {
    expect(workflowListAccessWhere(user)).toEqual({
      OR: [
        { userId: "user-1" },
        { AND: [{ userId: null }, { teamId: null }] },
        { teamId: { in: ["team-1"] } },
      ],
    });
    expect(workflowWriteAccessWhere(user)).toEqual({
      OR: [{ userId: "user-1" }, { teamId: { in: ["team-1"] } }],
    });
  });

  it("allows owned, team, and public workflows to be read", () => {
    expect(canReadWorkflow({ userId: "user-1", teamId: null }, user)).toBe(true);
    expect(canReadWorkflow({ userId: null, teamId: "team-1" }, user)).toBe(true);
    expect(canReadWorkflow({ userId: null, teamId: null }, user)).toBe(true);
    expect(canReadWorkflow({ userId: "other-user", teamId: "other-team" }, user)).toBe(false);
  });

  it("keeps viewers read-only for team workflows", () => {
    expect(workflowListAccessWhere(viewer)).toEqual({
      OR: [
        { userId: "viewer-1" },
        { AND: [{ userId: null }, { teamId: null }] },
        { teamId: { in: ["team-1"] } },
      ],
    });
    expect(workflowWriteAccessWhere(viewer)).toEqual({
      OR: [{ userId: "viewer-1" }, { teamId: { in: [] } }],
    });
  });

  it("serializes workflows and parses step config JSON", () => {
    const createdAt = new Date("2026-07-25T05:00:00.000Z");
    const updatedAt = new Date("2026-07-25T05:30:00.000Z");

    expect(
      serializeWorkflow({
        id: "workflow-1",
        name: "Nightly triage",
        description: null,
        isActive: true,
        createdAt,
        updatedAt,
        userId: "user-1",
        teamId: null,
        steps: [
          {
            id: "step-1",
            workflowId: "workflow-1",
            type: "create_session",
            name: "Open Jules session",
            config: "{\"prompt\":\"Fix failing tests\"}",
            order: 0,
            createdAt,
            updatedAt,
            nextStepId: null,
            conditionTrueStepId: null,
            conditionFalseStepId: null,
            parallelGroupId: null,
            waitForAll: false,
          },
        ],
      }),
    ).toEqual({
      id: "workflow-1",
      name: "Nightly triage",
      description: null,
      isActive: true,
      createdAt: "2026-07-25T05:00:00.000Z",
      updatedAt: "2026-07-25T05:30:00.000Z",
      userId: "user-1",
      teamId: null,
      steps: [
        {
          id: "step-1",
          type: "create_session",
          name: "Open Jules session",
          config: { prompt: "Fix failing tests" },
          order: 0,
          nextStepId: null,
          conditionTrueStepId: null,
          conditionFalseStepId: null,
          parallelGroupId: null,
          waitForAll: false,
        },
      ],
    });
  });

  it("serializes workflow runs and parses JSON context fields", () => {
    const startedAt = new Date("2026-07-25T06:00:00.000Z");

    expect(
      serializeWorkflowRun({
        id: "run-1",
        workflowId: "workflow-1",
        status: "pending",
        startedAt,
        completedAt: null,
        error: null,
        context: "{\"variables\":{\"workflowId\":\"workflow-1\"}}",
        triggeredBy: "manual",
        triggerData: "{\"source\":\"test\"}",
        workflow: { id: "workflow-1", name: "Nightly triage" },
      }),
    ).toEqual({
      id: "run-1",
      workflowId: "workflow-1",
      workflow: { id: "workflow-1", name: "Nightly triage" },
      status: "pending",
      startedAt: "2026-07-25T06:00:00.000Z",
      completedAt: null,
      error: null,
      context: { variables: { workflowId: "workflow-1" } },
      triggeredBy: "manual",
      triggerData: { source: "test" },
    });
  });

  it("converts workflow step payloads into Prisma create data", () => {
    expect(
      buildWorkflowStepCreateData(
        {
          id: "step-1",
          type: "condition",
          name: "Check state",
          config: { left: "$lastSessionState", operator: "equals", right: "FAILED" },
          conditionTrueStepId: "step-2",
        },
        3,
      ),
    ).toEqual({
      id: "step-1",
      type: "condition",
      name: "Check state",
      config: "{\"left\":\"$lastSessionState\",\"operator\":\"equals\",\"right\":\"FAILED\"}",
      order: 3,
      nextStepId: null,
      conditionTrueStepId: "step-2",
      conditionFalseStepId: null,
      parallelGroupId: null,
      waitForAll: false,
    });
  });

  it("preserves explicit parallel fields in workflow step create data", () => {
    expect(
      buildWorkflowStepCreateData(
        {
          id: "step-parallel",
          type: "create_session",
          config: { prompt: "Run" },
          parallelGroupId: "group-1",
          waitForAll: true,
        },
        0,
      ),
    ).toMatchObject({
      parallelGroupId: "group-1",
      waitForAll: true,
    });
  });

  it("builds stable trigger data for idempotent workflow runs", () => {
    expect(
      buildWorkflowRunTriggerData({
        payload: { b: 2, a: { z: true, c: "x" } },
        idempotencyKey: "manual-123",
      }),
    ).toEqual({
      payload: { b: 2, a: { z: true, c: "x" } },
      triggerFingerprint: "manual-123",
      idempotencyKey: "manual-123",
    });

    expect(
      buildWorkflowRunTriggerData({
        payload: { b: 2, a: { z: true, c: "x" } },
      }).triggerFingerprint,
    ).toBe('{"a":{"c":"x","z":true},"b":2}');
  });
});
