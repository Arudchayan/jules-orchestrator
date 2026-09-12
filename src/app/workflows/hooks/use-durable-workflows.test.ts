import { describe, expect, it } from "vitest"

import {
  DURABLE_STEP_TYPES,
  localToCreatePayload,
  mapDurableWorkflow,
  type DurableWorkflowPayload,
  type Workflow,
} from "./use-durable-workflows"

function localWorkflow(): Workflow {
  return {
    id: "local-1",
    name: "Local",
    description: "desc",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    steps: [
      { id: "s1", type: "create_session", config: { repo: "a/b" } },
      { id: "s2", type: "delay", config: {} },
    ],
  }
}

describe("mapDurableWorkflow", () => {
  it("maps serialized rows onto the local Workflow shape in step order", () => {
    const payload: DurableWorkflowPayload = {
      id: "wf-1",
      name: "Nightly",
      description: null,
      isActive: true,
      createdAt: "2026-02-01T00:00:00.000Z",
      updatedAt: "2026-02-02T00:00:00.000Z",
      steps: [
        { id: "b", type: "notify", config: { channel: "slack" }, order: 1 },
        { id: "a", type: "create_session", config: "oops", order: 0 },
        { id: "legacy", type: "delay", config: {}, order: 2 },
      ],
    }
    const mapped = mapDurableWorkflow(payload)
    expect(mapped.id).toBe("wf-1")
    expect(mapped.description).toBeUndefined()
    expect(mapped.steps.map((s) => s.id)).toEqual(["a", "b"])
    expect(mapped.steps[0].config).toEqual({})
  })
})

describe("localToCreatePayload", () => {
  it("keeps durable step types and counts skipped legacy steps", () => {
    const { payload, skippedSteps } = localToCreatePayload(localWorkflow())
    expect(payload.name).toBe("Local")
    expect(payload.isActive).toBe(true)
    expect(payload.steps).toHaveLength(1)
    expect(payload.steps[0].type).toBe("create_session")
    expect(payload.steps[0].order).toBe(0)
    expect(skippedSteps).toBe(1)
  })

  it("exposes every durable step type as mappable", () => {
    for (const type of DURABLE_STEP_TYPES) {
      const { skippedSteps } = localToCreatePayload({
        ...localWorkflow(),
        steps: [{ id: "x", type: type as "notify", config: {} }],
      })
      expect(skippedSteps).toBe(0)
    }
  })
})
