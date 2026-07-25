import { beforeEach, describe, expect, it, vi } from "vitest";

import { handleIntegrationIngress } from "./handle-ingress";

const prisma = {
  integration: {
    findFirst: vi.fn(),
  },
  integrationEvent: {
    create: vi.fn(),
  },
  operatorEvent: {
    create: vi.fn(),
  },
};

describe("handleIntegrationIngress", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("persists an IntegrationEvent when an active matching integration exists", async () => {
    prisma.integration.findFirst.mockResolvedValue({
      id: "integration-1",
      type: "github_actions",
    });
    prisma.integrationEvent.create.mockResolvedValue({ id: "event-1" });

    const result = await handleIntegrationIngress({
      prisma,
      provider: "github",
      eventType: "workflow_run.completed",
      payload: { action: "completed" },
      appUrl: "https://ops.example.com",
    });

    expect(result).toEqual({
      ok: true,
      persisted: "integrationEvent",
      eventId: "event-1",
      integrationId: "integration-1",
      deepLink: "https://ops.example.com/inbox?source=github",
    });
    expect(prisma.integration.findFirst).toHaveBeenCalledWith({
      where: { type: "github_actions", isActive: true },
      select: { id: true, type: true },
      orderBy: { createdAt: "desc" },
    });
    expect(prisma.integrationEvent.create).toHaveBeenCalledWith({
      data: {
        integrationId: "integration-1",
        eventType: "workflow_run.completed",
        payload: JSON.stringify({
          provider: "github",
          eventType: "workflow_run.completed",
          payload: { action: "completed" },
        }),
        status: "received",
      },
      select: { id: true },
    });
    expect(prisma.operatorEvent.create).not.toHaveBeenCalled();
  });

  it("uses the explicit integration id when supplied", async () => {
    prisma.integration.findFirst.mockResolvedValue({
      id: "integration-2",
      type: "slack",
    });
    prisma.integrationEvent.create.mockResolvedValue({ id: "event-2" });

    await handleIntegrationIngress({
      prisma,
      provider: "slack",
      eventType: "event_callback.app_mention",
      payload: { event: { type: "app_mention" } },
      integrationId: "integration-2",
    });

    expect(prisma.integration.findFirst).toHaveBeenCalledWith({
      where: { id: "integration-2", type: "slack", isActive: true },
      select: { id: true, type: true },
      orderBy: { createdAt: "desc" },
    });
  });

  it("writes an OperatorEvent when no integration exists", async () => {
    prisma.integration.findFirst.mockResolvedValue(null);
    prisma.operatorEvent.create.mockResolvedValue({ id: "operator-event-1" });

    const result = await handleIntegrationIngress({
      prisma,
      provider: "linear",
      eventType: "Issue.create",
      payload: { data: { id: "issue-1" } },
    });

    expect(result).toEqual({
      ok: true,
      persisted: "operatorEvent",
      eventId: "operator-event-1",
      integrationId: undefined,
      deepLink: undefined,
    });
    expect(prisma.operatorEvent.create).toHaveBeenCalledWith({
      data: {
        type: "integration.webhook.linear.Issue.create",
        payload: JSON.stringify({
          provider: "linear",
          eventType: "Issue.create",
          payload: { data: { id: "issue-1" } },
        }),
      },
      select: { id: true },
    });
    expect(prisma.integrationEvent.create).not.toHaveBeenCalled();
  });

  it("returns a structured no-op result if persistence fails", async () => {
    prisma.integration.findFirst.mockRejectedValue(new Error("db unavailable"));

    const result = await handleIntegrationIngress({
      prisma,
      provider: "slack",
      eventType: "event_callback.message",
      payload: { event: { type: "message" } },
    });

    expect(result).toEqual({
      ok: true,
      persisted: "none",
      eventId: undefined,
      integrationId: undefined,
      deepLink: undefined,
      error: "db unavailable",
    });
  });
});
