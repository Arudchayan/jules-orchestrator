import { safeFetch } from "@/lib/security";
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

class DiscordHandler implements IntegrationHandler {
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
      const response = await safeFetch(webhookUrl);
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
      const response = await safeFetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(message),
      });

      if (!response.ok) {
        throw new Error(`Discord webhook error: ${response.status}`);
      }

      return true;
    },

    // Send a simple text message
    async sendText(content: string) {
      const response = await safeFetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content }),
      });

      return response.ok;
    },

    // Send an embed
    async sendEmbed(embed: DiscordEmbed) {
      const response = await safeFetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ embeds: [embed] }),
      });

      return response.ok;
    },
  };
}

// Discord notification templates
export { discordTemplates } from "../session-notification-templates";

export const discordHandler = new DiscordHandler();
