import { describe, expect, it } from "vitest"

import {
  deserializeWorkflowDocument,
  serializeWorkflowDocument,
  workflowDocumentFileName,
} from "./workflow-document"

describe("workflow document import/export", () => {
  it("serializes workflow graphs as workflow/v1 JSON documents", () => {
    const serialized = serializeWorkflowDocument({
      name: "Nightly hygiene",
      description: "Clean up stale waiting sessions",
      steps: [
        {
          id: "find-waiting",
          type: "filter",
          name: "Find waiting",
          config: { state: "AWAITING_USER_FEEDBACK" },
          nextStepId: "notify",
        },
        {
          id: "notify",
          type: "notification",
          name: "Notify operator",
          config: { channel: "slack" },
        },
      ],
    })

    expect(JSON.parse(serialized)).toEqual({
      schema: "workflow/v1",
      workflow: {
        name: "Nightly hygiene",
        description: "Clean up stale waiting sessions",
        steps: [
          {
            id: "find-waiting",
            type: "filter",
            name: "Find waiting",
            config: { state: "AWAITING_USER_FEEDBACK" },
            nextStepId: "notify",
          },
          {
            id: "notify",
            type: "notification",
            name: "Notify operator",
            config: { channel: "slack" },
          },
        ],
      },
    })
  })

  it("deserializes a workflow/v1 document back to graph input", () => {
    expect(
      deserializeWorkflowDocument(
        JSON.stringify({
          schema: "workflow/v1",
          workflow: {
            name: "Dependency bump",
            steps: [{ id: "bump", type: "session", config: { prompt: "Update dependencies" } }],
          },
        }),
      ),
    ).toEqual({
      name: "Dependency bump",
      description: null,
      steps: [{ id: "bump", type: "session", config: { prompt: "Update dependencies" } }],
    })
  })

  it("rejects unsupported schemas", () => {
    expect(() =>
      deserializeWorkflowDocument(
        JSON.stringify({
          schema: "workflow/v0",
          workflow: { name: "Old", steps: [] },
        }),
      ),
    ).toThrow("Unsupported workflow document schema")
  })

  it("builds stable yaml extension filenames without yaml dependencies", () => {
    expect(workflowDocumentFileName("Nightly hygiene!")).toBe("nightly-hygiene.yaml")
  })
})
