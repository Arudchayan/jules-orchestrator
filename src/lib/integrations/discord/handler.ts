import { safeFetch } from "@/lib/security";
import type { NotificationPayload } from "../types";

interface DiscordEmbed {
  title?: string;
  description?: string;
  color?: number;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
}

interface DiscordMessage {
  embeds: DiscordEmbed[];
}

interface DiscordMessage {
  content?: string;
  embeds?: DiscordEmbed[];
}

// Build Discord message from notification
function buildDiscordMessage(notification: NotificationPayload): DiscordMessage {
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

  return [embed];
}

const colors = {
  info: 0x5865f2, // Discord blurple
  success: 0x57f287, // Green
  warning: 0xfee75c, // Yellow
  error: 0xed4245, // Red
};

// Factory function to create Discord client
export function createDiscordClient(webhookUrl: string) {
  return {
    // Send a message using the webhook
    async sendMessage(notification: NotificationPayload) {
      const embeds = buildDiscordMessage(notification);
      const response = await safeFetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ embeds }),
      });

      if (!response.ok) {
        throw new Error(`Discord webhook error: ${response.status}`);
      }

      return true;
    },
  };
}
