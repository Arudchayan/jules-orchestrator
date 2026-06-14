import { describe, it, expect } from "vitest";
import { sanitizeConfig } from "./security";

describe("sanitizeConfig", () => {
  it("should mask values with sensitive keys", () => {
    const config = {
      apiKey: "secret-123",
      password: "my-password",
      token: "xyz-token",
      accessKeyId: "aws-key",
      webhookUrl: "https://discord.com/api/webhooks/123/token",
      slackWebhookUrl: "https://hooks.slack.com/services/...",
    };

    const sanitized = sanitizeConfig(config) as Record<string, string>;

    expect(sanitized.apiKey).toBe("••••••••");
    expect(sanitized.password).toBe("••••••••");
    expect(sanitized.token).toBe("••••••••");
    expect(sanitized.accessKeyId).toBe("••••••••");
    expect(sanitized.webhookUrl).toBe("••••••••");
    expect(sanitized.slackWebhookUrl).toBe("••••••••");
  });

  it("should NOT mask non-sensitive keys", () => {
    const config = {
      projectUrl: "https://example.com",
      repoUrl: "https://github.com/owner/repo",
      avatarUrl: "https://example.com/avatar.png",
      webhookId: "12345",
      webhookName: "My Webhook",
      url: "https://example.com", // Generic URL should not be masked unless explicitly known sensitive
    };

    const sanitized = sanitizeConfig(config) as Record<string, string>;

    expect(sanitized.projectUrl).toBe("https://example.com");
    expect(sanitized.repoUrl).toBe("https://github.com/owner/repo");
    expect(sanitized.avatarUrl).toBe("https://example.com/avatar.png");
    expect(sanitized.webhookId).toBe("12345");
    expect(sanitized.webhookName).toBe("My Webhook");
    expect(sanitized.url).toBe("https://example.com");
  });

  it("should handle nested JSON strings", () => {
    const config = JSON.stringify({
      apiKey: "secret",
      publicData: "visible",
    });

    const sanitized = sanitizeConfig(config) as Record<string, string>;

    expect(sanitized.apiKey).toBe("••••••••");
    expect(sanitized.publicData).toBe("visible");
  });
});
