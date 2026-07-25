import { describe, expect, it } from "vitest"

import { validateWorkflowGraph } from "./workflow-graph-validator"

describe("validateWorkflowGraph", () => {
  it("accepts acyclic graphs with valid next references", () => {
    expect(
      validateWorkflowGraph([
        { id: "start", type: "session", config: {}, nextStepId: "check" },
        {
          id: "check",
          type: "condition",
          config: {},
          conditionTrueStepId: "notify",
          conditionFalseStepId: "done",
        },
        { id: "notify", type: "notification", config: {}, nextStepId: "done" },
        { id: "done", type: "end", config: {} },
      ]),
    ).toEqual({ valid: true, errors: [] })
  })

  it("reports missing next references", () => {
    expect(
      validateWorkflowGraph([
        { id: "start", type: "session", config: {}, nextStepId: "missing" },
      ]),
    ).toEqual({
      valid: false,
      errors: ['Step "start" references missing nextStepId "missing".'],
    })
  })

  it("reports cycles", () => {
    expect(
      validateWorkflowGraph([
        { id: "a", type: "session", config: {}, nextStepId: "b" },
        { id: "b", type: "session", config: {}, nextStepId: "a" },
      ]),
    ).toEqual({
      valid: false,
      errors: ['Workflow graph contains a cycle: a -> b -> a.'],
    })
  })
})
