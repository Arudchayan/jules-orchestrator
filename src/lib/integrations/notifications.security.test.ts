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

// Hoist safeFetch mock
const { mockSafeFetch } = vi.hoisted(() => ({ mockSafeFetch: vi.fn() }));

// Mock Security
vi.mock("@/lib/security", () => ({
  validateUrlSafety: vi.fn().mockResolvedValue(true),
  safeFetch: mockSafeFetch,
}));

describe("NotificationService SSRF Vulnerability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    // Default safe behavior
    mockSafeFetch.mockResolvedValue({
      ok: true,
      json: async () => ({}),
      text: async () => "",
    });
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

    // Simulate safeFetch throwing error for unsafe IP
    mockSafeFetch.mockRejectedValue(new Error("Unsafe IP address resolved: 127.0.0.1"));

    await notificationService.refreshChannels();

    const sendPromise = notificationService.send({
      type: "info",
      title: "Test",
      message: "SSRF Test",
      channels: ["webhook"],
    });

    await vi.runAllTimersAsync();

    const results = await sendPromise;

    expect(mockSafeFetch).toHaveBeenCalledWith(
        "http://localhost:3000/internal-admin",
        expect.anything()
    );
    expect(results[0].success).toBe(false);
    expect(results[0].error).toContain("Unsafe IP address");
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

    // Simulate safeFetch throwing error for unsafe IP
    mockSafeFetch.mockRejectedValue(new Error("Unsafe IP address resolved: 169.254.169.254"));


    await notificationService.refreshChannels();

    const sendPromise = notificationService.send({
      type: "info",
      title: "Test",
      message: "SSRF Test",
      channels: ["teams"],
    });

    await vi.runAllTimersAsync();

    const results = await sendPromise;

    expect(mockSafeFetch).toHaveBeenCalledWith(
        "http://169.254.169.254/latest/meta-data",
        expect.anything()
    );
    expect(results[0].success).toBe(false);
    expect(results[0].error).toContain("Unsafe IP address");
  });
});
