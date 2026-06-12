import { describe, expect, it } from "vitest";
import type { Workflow, WorkflowStep } from "./store/types";
import { workflowTopologyKey, workflowTopologyUnchanged } from "./workflow-topology";

function step(id: string, overrides: Partial<WorkflowStep> = {}): WorkflowStep {
  return {
    id,
    type: "session",
    name: id,
    config: {},
    ...overrides,
  };
}

describe("workflowTopologyKey", () => {
  it("changes when connectivity changes", () => {
    const before = [step("a", { nextStepId: "b" }), step("b")];
    const after = [step("a", { nextStepId: "c" }), step("c")];
    expect(workflowTopologyKey(before)).not.toBe(workflowTopologyKey(after));
  });

  it("ignores display name changes", () => {
    const before = [step("a", { name: "Old" })];
    const after = [step("a", { name: "New" })];
    expect(workflowTopologyKey(before)).toBe(workflowTopologyKey(after));
  });
});

describe("workflowTopologyUnchanged", () => {
  it("returns true when only layout-related fields would change", () => {
    const workflow: Workflow = {
      id: "wf-1",
      name: "Test",
      steps: [step("a", { nextStepId: "b" }), step("b")],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      layoutJson: "{}",
    };

    expect(
      workflowTopologyUnchanged(workflow, {
        steps: [
          step("a", { nextStepId: "b", name: "Renamed" }),
          step("b", { name: "Also renamed" }),
        ],
        layoutJson: '{"nodes":[]}',
      }),
    ).toBe(true);
  });
});
