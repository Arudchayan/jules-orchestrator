import { describe, expect, it } from "vitest";
import {
  AutomationRunCreateRequestSchema,
  AutomationRunRequestSchema,
  AutomationWorkflowCreateRequestSchema,
  AutomationWorkflowUpdateRequestSchema,
} from "./automation";
import { IntegrationWebhookProviderSchema } from "./webhooks";

describe("module contracts", () => {
  it("parses a valid automation run request", () => {
    const result = AutomationRunRequestSchema.parse({
      workflowId: "workflow-1",
      trigger: "manual",
      payload: { source: "test" },
    });

    expect(result.trigger).toBe("manual");
  });

  it("parses a valid automation workflow create request with durable step types", () => {
    const result = AutomationWorkflowCreateRequestSchema.parse({
      name: "Nightly triage",
      steps: [
        {
          type: "create_session",
          config: { prompt: "Fix failing tests" },
        },
      ],
    });

    expect(result).toEqual({
      name: "Nightly triage",
      isActive: true,
      steps: [
        {
          type: "create_session",
          config: { prompt: "Fix failing tests" },
        },
      ],
    });
  });

  it("rejects unsupported automation workflow step types", () => {
    expect(() =>
      AutomationWorkflowCreateRequestSchema.parse({
        name: "Nightly triage",
        steps: [{ type: "session", config: {} }],
      }),
    ).toThrow();
  });

  it("rejects empty automation workflow updates", () => {
    expect(() => AutomationWorkflowUpdateRequestSchema.parse({})).toThrow();
  });

  it("defaults run creation trigger and payload for workflow run routes", () => {
    const result = AutomationRunCreateRequestSchema.parse({});

    expect(result).toEqual({ trigger: "manual", payload: {} });
  });

  it("accepts run idempotency keys for workflow run routes", () => {
    const result = AutomationRunCreateRequestSchema.parse({ idempotencyKey: "abc-123" });

    expect(result).toEqual({
      trigger: "manual",
      payload: {},
      idempotencyKey: "abc-123",
    });
  });

  it("parses a supported integration webhook provider", () => {
    expect(IntegrationWebhookProviderSchema.parse("github")).toBe("github");
  });
});
