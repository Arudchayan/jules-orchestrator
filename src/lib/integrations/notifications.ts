// Unified notification service
import prisma from "@/lib/db";
import type { NotificationPayload } from "./types";
import { createSlackClient } from "./slack/handler";
import { createDiscordClient } from "./discord/handler";
import { safeFetch } from "@/lib/security";
import { logger } from "@/lib/logger";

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

    this.channels = new Map();

    if (process.env.SLACK_BOT_TOKEN) {
      const id = "slack-default";
      this.channels.set(id, {
        id,
        type: "slack",
        config: {
          botToken: process.env.SLACK_BOT_TOKEN,
          defaultChannel: process.env.SLACK_DEFAULT_CHANNEL ?? "#general",
        },
        isActive: true,
      });
    }

    if (process.env.DISCORD_WEBHOOK_URL) {
      const id = "discord-default";
      this.channels.set(id, {
        id,
        type: "discord",
        config: { webhookUrl: process.env.DISCORD_WEBHOOK_URL },
        isActive: true,
      });
    }

    if (process.env.TEAMS_WEBHOOK_URL) {
      const id = "teams-default";
      this.channels.set(id, {
        id,
        type: "teams",
        config: { webhookUrl: process.env.TEAMS_WEBHOOK_URL },
        isActive: true,
      });
    }

    this.initialized = true;
  }

  async refreshChannels() {
    this.initialized = false;
    this.channels.clear();
    await this.initialize();
  }

  async send(notification: NotificationPayload, userId?: string) {
    await this.initialize();

    // Get channels to send to
    const targetChannels = Array.from(this.channels.values()).filter((ch) =>
      notification.channels.includes(ch.type as "slack" | "discord" | "email" | "teams" | "webhook")
    );

    let notificationRecord: Awaited<ReturnType<typeof prisma.notification.create>> | undefined;
    try {
      notificationRecord = await prisma.notification.create({
        data: {
          type: notification.type,
          title: notification.title,
          message: notification.message,
          data: notification.data ? JSON.stringify(notification.data) : null,
          channels: JSON.stringify(notification.channels),
          status: "pending",
          userId,
        },
      });
    } catch (error) {
      logger.error({ err: error }, "Failed to log pending notification:");
    }

    const results: Array<{ channel: string; success: boolean; error?: string; retries?: number }> = [];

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

    if (notificationRecord) {
      try {
        let allSuccess = true;
        const errorMessages: string[] = [];
        for (const r of results) {
          if (!r.success) {
            allSuccess = false;
            errorMessages.push(`${r.channel}: ${r.error} (retries: ${r.retries})`);
          }
        }

        await prisma.notification.update({
          where: { id: notificationRecord.id },
          data: {
            status: allSuccess ? "sent" : "failed",
            sentAt: new Date(),
            error: errorMessages.length > 0 ? errorMessages.join("; ") : null,
          },
        });
      } catch (error) {
        logger.error({ err: error }, "Failed to update notification status:");
      }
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

    // safeFetch is used internally by the client
    const client = createDiscordClient(webhookUrl);
    await client.sendMessage(notification);
  }

  private async sendEmail(channel: NotificationChannel, notification: NotificationPayload) {
    const { fromEmail, toEmails } = channel.config as {
      fromEmail: string;
      toEmails: string[];
    };

    // For now, just log - would implement with nodemailer or similar
    logger.info({
      from: fromEmail,
      to: toEmails,
      subject: notification.title,
      body: notification.message,
    }, "Would send email:");
  }

  private async sendTeams(channel: NotificationChannel, notification: NotificationPayload) {
    const { webhookUrl } = channel.config as { webhookUrl: string };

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

    const response = await safeFetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(card),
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

    const response = await safeFetch(url, {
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
