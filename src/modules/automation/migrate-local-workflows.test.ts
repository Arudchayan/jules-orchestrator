import { describe, expect, it } from "vitest";

import {
  migrateLocalWorkflowToPrismaCreateInput,
  migrateLocalWorkflowsToPrismaCreateInputs,
} from "./migrate-local-workflows";

describe("migrate local workflows", () => {
  it("converts a Zustand workflow into Prisma workflow create input", () => {
    const input = {
      id: "local-workflow-1",
      name: "Local triage",
      description: "Imported from browser storage",
      createdAt: "2026-07-25T05:00:00.000Z",
      updatedAt: "2026-07-25T06:00:00.000Z",
      layoutJson: "{\"nodes\":[]}",
      steps: [
        {
          id: "step-1",
          type: "session" as const,
          name: "Start session",
          config: { prompt: "Fix the flaky test" },
          nextStepId: "step-2",
        },
        {
          id: "step-2",
          type: "notification" as const,
          config: { channel: "slack" },
        },
      ],
    };

    expect(
      migrateLocalWorkflowToPrismaCreateInput(input, {
        userId: "user-1",
        isActive: false,
      }),
    ).toEqual({
      id: "local-workflow-1",
      name: "Local triage",
      description: "Imported from browser storage",
      isActive: false,
      createdAt: new Date("2026-07-25T05:00:00.000Z"),
      updatedAt: new Date("2026-07-25T06:00:00.000Z"),
      user: { connect: { id: "user-1" } },
      steps: {
        create: [
          {
            id: "step-1",
            type: "create_session",
            name: "Start session",
            config: "{\"prompt\":\"Fix the flaky test\"}",
            order: 0,
            nextStepId: "step-2",
            conditionTrueStepId: null,
            conditionFalseStepId: null,
            parallelGroupId: null,
            waitForAll: false,
          },
          {
            id: "step-2",
            type: "notify",
            name: null,
            config: "{\"channel\":\"slack\"}",
            order: 1,
            nextStepId: null,
            conditionTrueStepId: null,
            conditionFalseStepId: null,
            parallelGroupId: null,
            waitForAll: false,
          },
        ],
      },
    });
  });

  it("converts multiple workflows and assigns team ownership when requested", () => {
    expect(
      migrateLocalWorkflowsToPrismaCreateInputs(
        [
          {
            id: "workflow-1",
            name: "One",
            steps: [],
            createdAt: "invalid",
          },
        ],
        { teamId: "team-1" },
      ),
    ).toEqual([
      {
        id: "workflow-1",
        name: "One",
        description: null,
        isActive: true,
        team: { connect: { id: "team-1" } },
        steps: { create: [] },
      },
    ]);
  });

  it("throws a useful error when step config cannot be serialized", () => {
    const config: Record<string, unknown> = {};
    config.self = config;

    expect(() =>
      migrateLocalWorkflowToPrismaCreateInput({
        id: "workflow-1",
        name: "Broken",
        steps: [{ id: "step-1", type: "session", config }],
        createdAt: "2026-07-25T05:00:00.000Z",
        updatedAt: "2026-07-25T05:00:00.000Z",
      }),
    ).toThrow("Workflow step step-1 config is not JSON-serializable");
  });
});
