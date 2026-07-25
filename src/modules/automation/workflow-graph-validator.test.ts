import { describe, expect, it } from "vitest"

import { validateWorkflowGraph } from "./workflow-graph-validator"

describe("validateWorkflowGraph", () => {
  it("accepts acyclic graphs with valid next references", () => {
    expect(
      validateWorkflowGraph([
        { id: "start", type: "create_session", config: {}, nextStepId: "check" },
        {
          id: "check",
          type: "condition",
          config: {},
          conditionTrueStepId: "notify",
          conditionFalseStepId: "done",
        },
        { id: "notify", type: "notify", config: {}, nextStepId: "done" },
        { id: "done", type: "wait_state", config: {} },
      ]),
    ).toEqual({ valid: true, errors: [] })
  })

  it("reports missing next references", () => {
    expect(
      validateWorkflowGraph([
        { id: "start", type: "create_session", config: {}, nextStepId: "missing" },
      ]),
    ).toEqual({
      valid: false,
      errors: ['Step "start" references missing nextStepId "missing".'],
    })
  })

  it("reports cycles", () => {
    expect(
      validateWorkflowGraph([
        { id: "a", type: "create_session", config: {}, nextStepId: "b" },
        { id: "b", type: "create_session", config: {}, nextStepId: "a" },
      ]),
    ).toEqual({
      valid: false,
      errors: ['Workflow graph contains a cycle: a -> b -> a.'],
    })
  })

  it("reports unsupported durable step types", () => {
    expect(
      validateWorkflowGraph([
        { id: "legacy", type: "session", config: {} },
      ]),
    ).toEqual({
      valid: false,
      errors: ['Step "legacy" has unsupported type "session".'],
    })
  })
})
