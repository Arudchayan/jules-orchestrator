
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { notificationService } from "./notifications";

// Mock Prisma
const mockFindMany = vi.fn();
const mockCreate = vi.fn();

vi.mock("@/lib/db", () => ({
  default: {
    notificationChannel: {
      findMany: (...args: unknown[]) => mockFindMany(...args),
    },
    notification: {
      create: (...args: unknown[]) => mockCreate(...args),
    },
  },
}));

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe("NotificationService SSRF Vulnerability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({}),
      text: async () => "",
    } as Response);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  it("should prevent SSRF by blocking requests to localhost", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "unsafe-channel",
        type: "webhook",
        config: JSON.stringify({
          url: "http://localhost:3000/internal-admin",
        }),
        isActive: true,
      },
    ]);

    await notificationService.refreshChannels();

    const sendPromise = notificationService.send({
      type: "info",
      title: "Test",
      message: "SSRF Test",
      channels: ["webhook"],
    });

    // Advance timers to skip backoff delays
    await vi.runAllTimersAsync();

    const results = await sendPromise;

    expect(mockFetch).not.toHaveBeenCalled();
    expect(results[0].success).toBe(false);
    expect(results[0].error).toContain("Invalid or unsafe URL");
  });

  it("should prevent SSRF by blocking requests to private IPs (Teams)", async () => {
     mockFindMany.mockResolvedValue([
      {
        id: "unsafe-teams",
        type: "teams",
        config: JSON.stringify({
          webhookUrl: "http://169.254.169.254/latest/meta-data",
        }),
        isActive: true,
      },
    ]);

    await notificationService.refreshChannels();

    const sendPromise = notificationService.send({
      type: "info",
      title: "Test",
      message: "SSRF Test",
      channels: ["teams"],
    });

    await vi.runAllTimersAsync();

    const results = await sendPromise;

    expect(mockFetch).not.toHaveBeenCalled();
    expect(results[0].success).toBe(false);
    expect(results[0].error).toContain("Invalid or unsafe URL");
  });
});
