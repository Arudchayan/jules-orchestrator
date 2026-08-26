import { describe, expect, it } from "vitest";
import {
  AutomationRunCreateRequestSchema,
  AutomationRunRequestSchema,
  AutomationWorkflowCreateRequestSchema,
  AutomationWorkflowUpdateRequestSchema,
} from "./automation";
import { InboxCardSchema, InboxCardsResponseSchema, InboxClaimRequestSchema } from "./inbox";
import {
  IntegrationWebhookIngressSchema,
  IntegrationWebhookProviderSchema,
  WebhookEnvelopeSchema,
} from "./webhooks";

describe("module contracts", () => {
  it("parses a valid inbox card", () => {
    const result = InboxCardSchema.parse({
      id: "card-1",
      prompt: "Fix the dashboard",
      state: "QUEUED",
      column: "needs_you",
      updatedAtMs: 1000,
    });

    expect(result.id).toBe("card-1");
  });

  it("parses the /api/inbox cards response and claim request contracts", () => {
    expect(
      InboxCardsResponseSchema.parse({
        ok: true,
        configured: true,
        snapshotAvailable: true,
        cards: [
          {
            id: "card-1",
            prompt: "Fix the dashboard",
            state: "AWAITING_USER_FEEDBACK",
            column: "needs_you",
            updatedAtMs: 1000,
          },
        ],
      }).cards,
    ).toHaveLength(1);
    expect(InboxClaimRequestSchema.parse({ sessionId: "session-1" })).toEqual({
      sessionId: "session-1",
    });
  });

  it("rejects an invalid inbox card column", () => {
    expect(() =>
      InboxCardSchema.parse({
        id: "card-1",
        sessionId: "session-1",
        prompt: "Fix the dashboard",
        state: "QUEUED",
        column: "unknown",
      }),
    ).toThrow();
  });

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

  it("rejects an invalid webhook envelope", () => {
    expect(() =>
      WebhookEnvelopeSchema.parse({
        id: "webhook-1",
        type: "not-supported",
        occurredAt: "2026-07-25T05:44:00.000Z",
        payload: {},
      }),
    ).toThrow();
  });

  it("parses a supported integration webhook provider", () => {
    expect(IntegrationWebhookProviderSchema.parse("github")).toBe("github");
  });

  it("parses a normalized integration webhook ingress payload", () => {
    const result = IntegrationWebhookIngressSchema.parse({
      provider: "linear",
      eventType: "Issue.create",
      payload: { data: { id: "issue-1" } },
    });

    expect(result.provider).toBe("linear");
  });
});
