// Discord Integration Handler
import type { IntegrationHandler, IntegrationEvent, NotificationPayload } from "../types";

interface DiscordEmbed {
  title?: string;
  description?: string;
  color?: number;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
  footer?: { text: string };
  timestamp?: string;
  url?: string;
}

interface DiscordMessage {
  content?: string;
  embeds?: DiscordEmbed[];
  components?: Array<{
    type: number;
    components: Array<{
      type: number;
      style: number;
      label: string;
      url?: string;
      custom_id?: string;
    }>;
  }>;
}

export class DiscordHandler implements IntegrationHandler {
  type = "discord" as const;

  async validateConfig(config: Record<string, unknown>): Promise<boolean> {
    const webhookUrl = config.webhookUrl as string;
    if (!webhookUrl) return false;

    try {
      const url = new URL(webhookUrl);
      if (url.protocol !== "https:") return false;
      // Allow both discord.com and discordapp.com
      if (url.hostname !== "discord.com" && url.hostname !== "discordapp.com") return false;
      if (!url.pathname.startsWith("/api/webhooks")) return false;
    } catch {
      return false;
    }

    // Test the webhook by fetching its info
    try {
      const response = await fetch(webhookUrl, { redirect: "error" });
      return response.ok;
    } catch {
      return false;
    }
  }

  verifySignature(_payload: string, _signature: string, _secret: string): boolean {
    // Discord uses Ed25519 signatures for interactions, but webhooks don't need verification
    return true;
  }

  async parseWebhook(
    _payload: unknown,
    _headers: Record<string, string>
  ): Promise<IntegrationEvent | null> {
    // Discord interactions would be handled here
    return null;
  }

  async sendNotification(_notification: NotificationPayload): Promise<void> {
    // Implementation in sendDiscordMessage
  }
}

// Discord colors
const colors = {
  info: 0x5865f2, // Discord blurple
  success: 0x57f287, // Green
  warning: 0xfee75c, // Yellow
  error: 0xed4245, // Red
};

// Build Discord message from notification
export function buildDiscordMessage(notification: NotificationPayload): DiscordMessage {
  const embed: DiscordEmbed = {
    title: notification.title,
    description: notification.message,
    color: colors[notification.type],
    timestamp: new Date().toISOString(),
  };

  // Add fields for additional data
  if (notification.data) {
    embed.fields = [];

    if (notification.data.sessionId) {
      embed.fields.push({
        name: "Session ID",
        value: notification.data.sessionId,
        inline: true,
      });
    }

    if (notification.data.prUrl) {
      embed.fields.push({
        name: "Pull Request",
        value: `[View PR](${notification.data.prUrl})`,
        inline: true,
      });
    }

    if (notification.data.deploymentUrl) {
      embed.fields.push({
        name: "Deployment",
        value: `[View](${notification.data.deploymentUrl})`,
        inline: true,
      });
    }
  }

  const message: DiscordMessage = {
    embeds: [embed],
  };

  // Add button components
  if (notification.data?.buttons && notification.data.buttons.length > 0) {
    message.components = [
      {
        type: 1, // Action Row
        components: notification.data.buttons.slice(0, 5).map((btn) => ({
          type: 2, // Button
          style: btn.style === "danger" ? 4 : btn.url ? 5 : 1, // Danger, Link, or Primary
          label: btn.text,
          url: btn.url,
        })),
      },
    ];
  }

  return message;
}

// Factory function to create Discord client
export function createDiscordClient(webhookUrl: string) {
  return {
    // Send a message using the webhook
    async sendMessage(notification: NotificationPayload) {
      const message = buildDiscordMessage(notification);
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(message),
        redirect: "error",
      });

      if (!response.ok) {
        throw new Error(`Discord webhook error: ${response.status}`);
      }

      return true;
    },

    // Send a simple text message
    async sendText(content: string) {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content }),
        redirect: "error",
      });

      return response.ok;
    },

    // Send an embed
    async sendEmbed(embed: DiscordEmbed) {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ embeds: [embed] }),
        redirect: "error",
      });

      return response.ok;
    },
  };
}

// Discord notification templates
export const discordTemplates = {
  sessionCreated: (sessionId: string, title: string, repoName: string): NotificationPayload => ({
    type: "info",
    title: "🤖 New Jules Session",
    message: `Started working on **${title}** in \`${repoName}\``,
    channels: ["discord"],
    data: {
      sessionId,
      buttons: [
        { text: "View Session", url: `${process.env.NEXT_PUBLIC_APP_URL}/sessions/${sessionId}` },
      ],
    },
  }),

  sessionCompleted: (sessionId: string, title: string, prUrl?: string): NotificationPayload => ({
    type: "success",
    title: "✅ Session Completed",
    message: `Jules finished **${title}**${prUrl ? "\n\nA pull request has been created!" : ""}`,
    channels: ["discord"],
    data: {
      sessionId,
      prUrl,
      buttons: prUrl
        ? [
            { text: "View PR", url: prUrl },
            { text: "View Session", url: `${process.env.NEXT_PUBLIC_APP_URL}/sessions/${sessionId}` },
          ]
        : [{ text: "View Session", url: `${process.env.NEXT_PUBLIC_APP_URL}/sessions/${sessionId}` }],
    },
  }),

  sessionFailed: (sessionId: string, title: string, error: string): NotificationPayload => ({
    type: "error",
    title: "❌ Session Failed",
    message: `Jules encountered an error on **${title}**\n\n\`\`\`${error}\`\`\``,
    channels: ["discord"],
    data: {
      sessionId,
      buttons: [
        { text: "View Session", url: `${process.env.NEXT_PUBLIC_APP_URL}/sessions/${sessionId}` },
      ],
    },
  }),

  approvalRequired: (sessionId: string, title: string, planSummary: string): NotificationPayload => ({
    type: "warning",
    title: "⏳ Approval Required",
    message: `Jules needs your approval for **${title}**\n\n**Plan:**\n${planSummary}`,
    channels: ["discord"],
    data: {
      sessionId,
      buttons: [
        { text: "Review & Approve", url: `${process.env.NEXT_PUBLIC_APP_URL}/sessions/${sessionId}` },
      ],
    },
  }),

  ciFailure: (repoName: string, workflowName: string, branch: string, sessionId?: string): NotificationPayload => ({
    type: "error",
    title: "🔴 CI Failed",
    message: `**${workflowName}** failed on \`${repoName}\` (${branch})${sessionId ? "\n\nJules is working on a fix!" : ""}`,
    channels: ["discord"],
    data: {
      sessionId,
      buttons: sessionId
        ? [{ text: "View Fix", url: `${process.env.NEXT_PUBLIC_APP_URL}/sessions/${sessionId}` }]
        : [],
    },
  }),

  vulnerabilityDetected: (packageName: string, severity: string, repoName: string): NotificationPayload => ({
    type: severity === "critical" || severity === "high" ? "error" : "warning",
    title: `🔒 Security Vulnerability: ${severity.toUpperCase()}`,
    message: `Found vulnerability in **${packageName}** in \`${repoName}\``,
    channels: ["discord"],
    data: {},
  }),
};

export const discordHandler = new DiscordHandler();
