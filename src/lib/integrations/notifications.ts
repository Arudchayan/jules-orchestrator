// Unified notification service
import prisma from "@/lib/db";
import type { NotificationPayload } from "./types";
import { createSlackClient } from "./slack/handler";
import { createDiscordClient } from "./discord/handler";
import { validateUrlSafety } from "@/lib/security";

interface NotificationChannel {
  id: string;
  type: "slack" | "discord" | "email" | "teams" | "webhook";
  config: Record<string, unknown>;
  isActive: boolean;
}

interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelayMs: 1000,
  maxDelayMs: 10000,
};

// Retry helper with exponential backoff
async function withRetry<T>(
  fn: () => Promise<T>,
  config: RetryConfig = DEFAULT_RETRY_CONFIG
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt < config.maxRetries) {
        // Exponential backoff with jitter
        const delay = Math.min(
          config.baseDelayMs * Math.pow(2, attempt) + Math.random() * 1000,
          config.maxDelayMs
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

class NotificationService {
  private channels: Map<string, NotificationChannel> = new Map();
  private initialized = false;

  async initialize() {
    if (this.initialized) return;

    try {
      const channels = await prisma.notificationChannel.findMany({
        where: { isActive: true },
      });

      for (const channel of channels) {
        this.channels.set(channel.id, {
          id: channel.id,
          type: channel.type as NotificationChannel["type"],
          config: JSON.parse(channel.config),
          isActive: channel.isActive,
        });
      }

      this.initialized = true;
    } catch (error) {
      console.error("Failed to initialize notification service:", error);
    }
  }

  async refreshChannels() {
    this.initialized = false;
    this.channels.clear();
    await this.initialize();
  }

  async send(notification: NotificationPayload, userId?: string) {
    await this.initialize();

    const results: Array<{ channel: string; success: boolean; error?: string; retries?: number }> = [];

    // Get channels to send to
    const targetChannels = Array.from(this.channels.values()).filter((ch) =>
      notification.channels.includes(ch.type as "slack" | "discord" | "email" | "teams")
    );

    // Send to each channel with retry in parallel
    const promises = targetChannels.map(async (channel) => {
      let retries = 0;
      try {
        await withRetry(async () => {
          retries++;
          switch (channel.type) {
            case "slack":
              await this.sendSlack(channel, notification);
              break;
            case "discord":
              await this.sendDiscord(channel, notification);
              break;
            case "email":
              await this.sendEmail(channel, notification);
              break;
            case "teams":
              await this.sendTeams(channel, notification);
              break;
            case "webhook":
              await this.sendWebhook(channel, notification);
              break;
          }
        });
        return { channel: channel.type, success: true, retries: retries - 1 };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        return { channel: channel.type, success: false, error: errorMessage, retries: retries - 1 };
      }
    });

    results.push(...(await Promise.all(promises)));

    // Log the notification
    try {
      await prisma.notification.create({
        data: {
          type: notification.type,
          title: notification.title,
          message: notification.message,
          data: notification.data ? JSON.stringify(notification.data) : null,
          channels: JSON.stringify(notification.channels),
          status: results.every((r) => r.success) ? "sent" : "failed",
          sentAt: new Date(),
          error: results
            .filter((r) => !r.success)
            .map((r) => `${r.channel}: ${r.error} (retries: ${r.retries})`)
            .join("; ") || null,
          userId,
        },
      });
    } catch (error) {
      console.error("Failed to log notification:", error);
    }

    return results;
  }

  private async sendSlack(channel: NotificationChannel, notification: NotificationPayload) {
    const { botToken, defaultChannel } = channel.config as {
      botToken: string;
      defaultChannel: string;
    };

    const client = createSlackClient(botToken);
    await client.postMessage(defaultChannel, notification);
  }

  private async sendDiscord(channel: NotificationChannel, notification: NotificationPayload) {
    const { webhookUrl } = channel.config as { webhookUrl: string };

    if (!await validateUrlSafety(webhookUrl)) {
      throw new Error(`Invalid or unsafe URL: ${webhookUrl}`);
    }

    const client = createDiscordClient(webhookUrl);
    await client.sendMessage(notification);
  }

  private async sendEmail(channel: NotificationChannel, notification: NotificationPayload) {
    const { smtpHost, smtpPort, smtpUser, smtpPass, fromEmail, toEmails } = channel.config as {
      smtpHost: string;
      smtpPort: number;
      smtpUser: string;
      smtpPass: string;
      fromEmail: string;
      toEmails: string[];
    };

    // For now, just log - would implement with nodemailer or similar
    console.log("Would send email:", {
      from: fromEmail,
      to: toEmails,
      subject: notification.title,
      body: notification.message,
    });
  }

  private async sendTeams(channel: NotificationChannel, notification: NotificationPayload) {
    const { webhookUrl } = channel.config as { webhookUrl: string };

    if (!await validateUrlSafety(webhookUrl)) {
      throw new Error(`Invalid or unsafe URL: ${webhookUrl}`);
    }

    // Teams uses a specific message card format
    const card = {
      "@type": "MessageCard",
      "@context": "http://schema.org/extensions",
      themeColor:
        notification.type === "success"
          ? "00FF00"
          : notification.type === "error"
            ? "FF0000"
            : notification.type === "warning"
              ? "FFFF00"
              : "0078D7",
      summary: notification.title,
      sections: [
        {
          activityTitle: notification.title,
          activitySubtitle: new Date().toISOString(),
          text: notification.message,
          facts: notification.data?.sessionId
            ? [{ name: "Session ID", value: notification.data.sessionId }]
            : [],
        },
      ],
      potentialAction: notification.data?.buttons?.map((btn) => ({
        "@type": "OpenUri",
        name: btn.text,
        targets: [{ os: "default", uri: btn.url }],
      })),
    };

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(card),
      redirect: "error",
    });

    if (!response.ok) {
      throw new Error(`Teams webhook failed: ${response.status}`);
    }
  }

  private async sendWebhook(channel: NotificationChannel, notification: NotificationPayload) {
    const { url, headers } = channel.config as {
      url: string;
      headers?: Record<string, string>;
    };

    if (!await validateUrlSafety(url)) {
      throw new Error(`Invalid or unsafe URL: ${url}`);
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify({
        type: notification.type,
        title: notification.title,
        message: notification.message,
        data: notification.data,
        timestamp: new Date().toISOString(),
      }),
      redirect: "error",
    });

    if (!response.ok) {
      throw new Error(`Webhook failed: ${response.status}`);
    }
  }
}

// Singleton instance
export const notificationService = new NotificationService();

// Convenience functions
export async function notify(notification: NotificationPayload, userId?: string) {
  return notificationService.send(notification, userId);
}

export async function notifySessionCreated(
  sessionId: string,
  title: string,
  repoName: string,
  channels: NotificationPayload["channels"] = ["slack", "discord"]
) {
  return notify({
    type: "info",
    title: "New Session Started",
    message: `Jules is working on "${title}" in ${repoName}`,
    channels,
    data: {
      sessionId,
      actionUrl: `/sessions/${sessionId}`,
    },
  });
}

export async function notifySessionCompleted(
  sessionId: string,
  title: string,
  prUrl?: string,
  channels: NotificationPayload["channels"] = ["slack", "discord"]
) {
  return notify({
    type: "success",
    title: "Session Completed",
    message: `Jules finished "${title}"${prUrl ? " and created a PR" : ""}`,
    channels,
    data: {
      sessionId,
      prUrl,
      buttons: prUrl
        ? [
            { text: "View PR", url: prUrl },
            { text: "View Session", url: `/sessions/${sessionId}` },
          ]
        : [{ text: "View Session", url: `/sessions/${sessionId}` }],
    },
  });
}

export async function notifySessionFailed(
  sessionId: string,
  title: string,
  error: string,
  channels: NotificationPayload["channels"] = ["slack", "discord"]
) {
  return notify({
    type: "error",
    title: "Session Failed",
    message: `Jules encountered an error on "${title}": ${error}`,
    channels,
    data: {
      sessionId,
      buttons: [{ text: "View Session", url: `/sessions/${sessionId}` }],
    },
  });
}

export async function notifyApprovalRequired(
  sessionId: string,
  title: string,
  planSummary: string,
  channels: NotificationPayload["channels"] = ["slack", "discord"]
) {
  return notify({
    type: "warning",
    title: "Plan Approval Required",
    message: `Jules needs approval for "${title}"\n\nPlan: ${planSummary}`,
    channels,
    data: {
      sessionId,
      buttons: [
        { text: "Approve", url: `/sessions/${sessionId}?action=approve`, style: "primary" },
        { text: "View Details", url: `/sessions/${sessionId}` },
      ],
    },
  });
}

export async function notifyDeploymentFailed(
  platform: string,
  projectName: string,
  error: string,
  sessionId?: string,
  channels: NotificationPayload["channels"] = ["slack", "discord"]
) {
  return notify({
    type: "error",
    title: `${platform} Deployment Failed`,
    message: `${projectName} deployment failed: ${error}${sessionId ? "\n\nJules is working on a fix." : ""}`,
    channels,
    data: {
      sessionId,
      buttons: sessionId ? [{ text: "View Fix", url: `/sessions/${sessionId}` }] : [],
    },
  });
}

export async function notifyCIFailed(
  repoName: string,
  workflowName: string,
  branch: string,
  sessionId?: string,
  channels: NotificationPayload["channels"] = ["slack", "discord"]
) {
  return notify({
    type: "error",
    title: "CI Failed",
    message: `${workflowName} failed on ${repoName} (${branch})${sessionId ? "\n\nJules is working on a fix." : ""}`,
    channels,
    data: {
      sessionId,
      buttons: sessionId ? [{ text: "View Fix", url: `/sessions/${sessionId}` }] : [],
    },
  });
}

export async function notifyVulnerabilityDetected(
  packageName: string,
  severity: string,
  repoName: string,
  sessionId?: string,
  channels: NotificationPayload["channels"] = ["slack", "discord"]
) {
  return notify({
    type: severity === "critical" || severity === "high" ? "error" : "warning",
    title: `Security Vulnerability: ${severity.toUpperCase()}`,
    message: `Found vulnerability in ${packageName} (${repoName})${sessionId ? "\n\nJules is updating the dependency." : ""}`,
    channels,
    data: {
      sessionId,
      buttons: sessionId ? [{ text: "View Fix", url: `/sessions/${sessionId}` }] : [],
    },
  });
}
