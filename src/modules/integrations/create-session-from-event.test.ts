import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSessionFromIntegrationEvent } from "./create-session-from-event";

const prisma = {
  session: {
    create: vi.fn(),
  },
  integrationEvent: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  userJulesKey: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
  },
};

describe("createSessionFromIntegrationEvent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    prisma.session.create.mockResolvedValue({ id: "local-session-1" });
    prisma.integrationEvent.findUnique.mockResolvedValue({
      integration: { userId: "user-1" },
    });
    prisma.integrationEvent.update.mockResolvedValue({ id: "event-1" });
  });

  it("creates a local GitHub session stub when the jules-orchestrator label is applied", async () => {
    const result = await createSessionFromIntegrationEvent({
      prisma,
      provider: "github",
      eventType: "issues.labeled",
      eventId: "event-1",
      payload: {
        action: "labeled",
        label: { name: "jules-orchestrator" },
        repository: { full_name: "acme/app", default_branch: "main" },
        issue: {
          number: 42,
          title: "Fix flaky tests",
          html_url: "https://github.com/acme/app/issues/42",
          body: "The auth suite is flaky.",
        },
      },
    });

    expect(result).toEqual({
      action: "stub",
      sessionId: "local-session-1",
      commentPosted: false,
    });
    expect(prisma.session.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        julesSessionId: "stub:github:event-1",
        title: "Fix flaky tests",
        prompt: expect.stringContaining("The auth suite is flaky."),
        state: "QUEUED",
        triggeredBy: "integration",
        triggerSource: "github:issues.labeled",
      }),
      select: { id: true },
    });
    expect(prisma.integrationEvent.update).toHaveBeenCalledWith({
      where: { id: "event-1" },
      data: expect.objectContaining({
        sessionId: "local-session-1",
        status: "processed",
      }),
    });
  });

  it("skips unlabeled GitHub events so the native jules label can coexist", async () => {
    const result = await createSessionFromIntegrationEvent({
      prisma,
      provider: "github",
      eventType: "issues.labeled",
      eventId: "event-2",
      payload: {
        action: "labeled",
        label: { name: "jules" },
        repository: { full_name: "acme/app" },
        issue: { title: "Native Jules handles this" },
      },
    });

    expect(result).toEqual({ action: "skipped", commentPosted: false });
    expect(prisma.session.create).not.toHaveBeenCalled();
  });

  it("creates a Linear issue stub and comments when a token is available", async () => {
    vi.stubEnv("LINEAR_API_KEY", "linear-token");
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    const result = await createSessionFromIntegrationEvent({
      prisma,
      provider: "linear",
      eventType: "Issue.update",
      eventId: "event-linear",
      appUrl: "https://ops.example.com",
      payload: {
        action: "update",
        data: {
          id: "lin-1",
          identifier: "OPS-123",
          title: "Investigate deploy timeout",
          url: "https://linear.app/acme/issue/OPS-123",
          labels: [{ name: "jules-orchestrator" }],
          state: { name: "Ready for Jules" },
        },
      },
    });

    expect(result).toEqual({
      action: "stub",
      sessionId: "local-session-1",
      commentPosted: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.linear.app/graphql",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "linear-token",
        }),
      }),
    );
  });
});
