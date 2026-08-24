// Slack Integration Handler
import { safeFetch } from "@/lib/security";
import type { NotificationPayload } from "../types";

interface SlackBlock {
  type: string;
  text?: { type: string; text: string; emoji?: boolean };
  elements?: Array<{ type: string; text?: { type: string; text: string }; url?: string; action_id?: string; style?: string; value?: string }>;
  accessory?: { type: string; text?: { type: string; text: string }; url?: string };
  fields?: Array<{ type: string; text: string }>;
}

// Slack message builder
function buildSlackMessage(notification: NotificationPayload): {
  blocks: SlackBlock[];
  text: string;
} {
  const blocks: SlackBlock[] = [];

  // Header
  const emoji =
    notification.type === "success"
      ? "✅"
      : notification.type === "error"
        ? "❌"
        : notification.type === "warning"
          ? "⚠️"
          : "ℹ️";

  blocks.push({
    type: "header",
    text: {
      type: "plain_text",
      text: `${emoji} ${notification.title}`,
      emoji: true,
    },
  });

  // Message
  blocks.push({
    type: "section",
    text: {
      type: "mrkdwn",
      text: notification.message,
    },
  });

  // Additional data
  if (notification.data) {
    const fields: { type: string; text: string }[] = [];

    if (notification.data.sessionId) {
      fields.push({
        type: "mrkdwn",
        text: `*Session ID:*\n${notification.data.sessionId}`,
      });
    }

    if (notification.data.prUrl) {
      fields.push({
        type: "mrkdwn",
        text: `*Pull Request:*\n<${notification.data.prUrl}|View PR>`,
      });
    }

    if (notification.data.deploymentUrl) {
      fields.push({
        type: "mrkdwn",
        text: `*Deployment:*\n<${notification.data.deploymentUrl}|View>`,
      });
    }

    if (fields.length > 0) {
      blocks.push({
        type: "section",
        fields,
      });
    }

    // Action buttons
    if (notification.data.buttons && notification.data.buttons.length > 0) {
      blocks.push({
        type: "actions",
        elements: notification.data.buttons.map((btn, idx) => ({
          type: "button",
          text: {
            type: "plain_text",
            text: btn.text,
          },
          url: btn.url,
          action_id: `button_${idx}`,
          style: btn.style === "danger" ? "danger" : undefined,
        })),
      });
    }
  }

  return {
    blocks,
    text: `${notification.title}: ${notification.message}`,
  };
}

// Factory function to create Slack API client
export function createSlackClient(botToken: string) {
  const baseUrl = "https://slack.com/api";

  async function request<T>(method: string, data: Record<string, unknown> = {}): Promise<T> {
    const response = await safeFetch(`${baseUrl}/${method}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${botToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();
    if (!result.ok) {
      throw new Error(`Slack API error: ${result.error}`);
    }

    return result;
  }

  return {
    // Send a message
    async postMessage(channel: string, notification: NotificationPayload) {
      const { blocks, text } = buildSlackMessage(notification);
      return request<{ ok: boolean; ts: string; channel: string }>("chat.postMessage", {
        channel,
        text,
        blocks,
      });
    },
  };
}
