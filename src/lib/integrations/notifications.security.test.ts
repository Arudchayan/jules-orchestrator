
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { notificationService } from "./notifications";

interface NotificationServiceInternal {
  initialized: boolean;
  channels: Map<string, unknown>;
}

function asInternal(svc: typeof notificationService): NotificationServiceInternal {
  return svc as unknown as NotificationServiceInternal;
}

// Mock Prisma — notification.create returns undefined so notificationRecord is falsy,
// skipping the update branch entirely. No DB calls needed for these SSRF tests.
const mockCreate = vi.fn();
const mockUpdate = vi.fn();

vi.mock("@/lib/db", () => ({
  default: {
    notification: {
      create: (...args: unknown[]) => mockCreate(...args),
      update: (...args: unknown[]) => mockUpdate(...args),
    },
  },
}));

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
    // Reset singleton service state between tests so injected channels don't bleed over
    asInternal(notificationService).initialized = false;
    asInternal(notificationService).channels = new Map();
  });

  it("should prevent SSRF by blocking requests to localhost", async () => {
    // Initialize() now reads from env vars, not the DB. Inject the unsafe channel
    // directly into the service's internal Map so the SSRF check in safeFetch fires.
    asInternal(notificationService).channels = new Map([
      [
        "unsafe-channel",
        {
          id: "unsafe-channel",
          type: "webhook",
          config: { url: "http://localhost:3000/internal-admin" },
          isActive: true,
        },
      ],
    ]);
    asInternal(notificationService).initialized = true;

    const sendPromise = notificationService.send({
      type: "info",
      title: "Test",
      message: "SSRF Test",
      channels: ["webhook"],
    });

    // Advance timers to exhaust withRetry backoff delays
    await vi.runAllTimersAsync();

    const results = await sendPromise;

    expect(mockFetch).not.toHaveBeenCalled();
    expect(results[0].success).toBe(false);
    expect(results[0].error).toContain("Invalid or unsafe URL");
  });

  it("should prevent SSRF by blocking requests to private IPs (Teams)", async () => {
    asInternal(notificationService).channels = new Map([
      [
        "unsafe-teams",
        {
          id: "unsafe-teams",
          type: "teams",
          config: { webhookUrl: "http://169.254.169.254/latest/meta-data" },
          isActive: true,
        },
      ],
    ]);
    asInternal(notificationService).initialized = true;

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
