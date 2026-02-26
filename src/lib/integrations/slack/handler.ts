// Slack Integration Handler
import { safeFetch } from "@/lib/security";
import type { IntegrationHandler, IntegrationEvent, NotificationPayload } from "../types";
import { verifyHmacSignature } from "../utils";

interface SlackBlock {
  type: string;
  text?: { type: string; text: string; emoji?: boolean };
  elements?: Array<{ type: string; text?: { type: string; text: string }; url?: string; action_id?: string; style?: string; value?: string }>;
  accessory?: { type: string; text?: { type: string; text: string }; url?: string };
  fields?: Array<{ type: string; text: string }>;
}

interface SlackInteractionPayload {
  type: "block_actions" | "view_submission" | "shortcut";
  user: { id: string; username: string };
  actions?: Array<{ action_id: string; value: string }>;
  trigger_id?: string;
  response_url?: string;
}

class SlackHandler implements IntegrationHandler {
  type = "slack" as const;

  async validateConfig(config: Record<string, unknown>): Promise<boolean> {
    const token = config.botToken as string;
    if (!token) return false;

    try {
      const response = await safeFetch("https://slack.com/api/auth.test", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      const data = await response.json();
      return data.ok === true;
    } catch {
      return false;
    }
  }

  verifySignature(payload: string, signature: string, secret: string): boolean {
    // Slack uses a timestamp-based signature
    // Format: v0=hmac_sha256(timestamp:body)
    return verifyHmacSignature(payload, signature.replace("v0=", ""), secret);
  }

  async parseWebhook(
    payload: unknown,
    _headers: Record<string, string>
  ): Promise<IntegrationEvent | null> {
    const slackPayload = payload as SlackInteractionPayload;

    if (slackPayload.type === "block_actions" && slackPayload.actions) {
      const action = slackPayload.actions[0];

      if (action.action_id === "approve_plan") {
        return {
          id: `slack-${Date.now()}`,
          type: "pr.review_requested",
          source: "slack",
          timestamp: new Date().toISOString(),
          payload: payload as Record<string, unknown>,
        };
      }
    }

    return null;
  }

  async sendNotification(_notification: NotificationPayload): Promise<void> {
    // This would be called by the notification service
    // Implementation is in sendSlackMessage below
  }
}

// Slack message builder
export function buildSlackMessage(notification: NotificationPayload): {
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
    // Test authentication
    async authTest() {
      return request<{ ok: boolean; user_id: string; team_id: string }>("auth.test");
    },

    // Send a message
    async postMessage(channel: string, notification: NotificationPayload) {
      const { blocks, text } = buildSlackMessage(notification);
      return request<{ ok: boolean; ts: string; channel: string }>("chat.postMessage", {
        channel,
        text,
        blocks,
      });
    },

    // Send a simple text message
    async postText(channel: string, text: string) {
      return request<{ ok: boolean; ts: string }>("chat.postMessage", {
        channel,
        text,
      });
    },

    // Update a message
    async updateMessage(channel: string, ts: string, notification: NotificationPayload) {
      const { blocks, text } = buildSlackMessage(notification);
      return request<{ ok: boolean }>("chat.update", {
        channel,
        ts,
        text,
        blocks,
      });
    },

    // List channels
    async listChannels() {
      return request<{
        ok: boolean;
        channels: Array<{ id: string; name: string; is_private: boolean }>;
      }>("conversations.list", {
        types: "public_channel,private_channel",
        limit: 100,
      });
    },

    // Send ephemeral message (only visible to one user)
    async postEphemeral(channel: string, user: string, text: string) {
      return request<{ ok: boolean }>("chat.postEphemeral", {
        channel,
        user,
        text,
      });
    },

    // Respond to interaction (using response_url)
    async respondToInteraction(responseUrl: string, message: { text: string; replace_original?: boolean }) {
      const response = await safeFetch(responseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(message),
      });
      return response.ok;
    },
  };
}

// Session notification templates
export const slackTemplates = {
  sessionCreated: (sessionId: string, title: string, repoName: string) => ({
    type: "info" as const,
    title: "New Session Started",
    message: `Jules is working on "${title}" in ${repoName}`,
    channels: ["slack"] as const,
    data: {
      sessionId,
      buttons: [
        { text: "View Session", url: `/sessions/${sessionId}` },
      ],
    },
  }),

  sessionCompleted: (sessionId: string, title: string, prUrl?: string) => ({
    type: "success" as const,
    title: "Session Completed",
    message: `Jules finished working on "${title}"${prUrl ? " and created a PR" : ""}`,
    channels: ["slack"] as const,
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
  }),

  sessionFailed: (sessionId: string, title: string, error: string) => ({
    type: "error" as const,
    title: "Session Failed",
    message: `Jules encountered an error working on "${title}": ${error}`,
    channels: ["slack"] as const,
    data: {
      sessionId,
      buttons: [
        { text: "View Session", url: `/sessions/${sessionId}` },
        { text: "Retry", url: `/sessions/${sessionId}?action=retry`, style: "primary" as const },
      ],
    },
  }),

  approvalRequired: (sessionId: string, title: string, planSummary: string) => ({
    type: "warning" as const,
    title: "Plan Approval Required",
    message: `Jules is waiting for approval on "${title}"\n\n*Plan:*\n${planSummary}`,
    channels: ["slack"] as const,
    data: {
      sessionId,
      buttons: [
        { text: "Approve Plan", url: `/sessions/${sessionId}?action=approve`, style: "primary" as const },
        { text: "View Details", url: `/sessions/${sessionId}` },
      ],
    },
  }),

  deploymentFailed: (platform: string, projectName: string, error: string, sessionId?: string) => ({
    type: "error" as const,
    title: `${platform} Deployment Failed`,
    message: `Deployment for ${projectName} failed: ${error}${sessionId ? "\n\nJules is working on a fix." : ""}`,
    channels: ["slack"] as const,
    data: {
      sessionId,
      buttons: sessionId
        ? [{ text: "View Fix Session", url: `/sessions/${sessionId}` }]
        : [],
    },
  }),
};

export const slackHandler = new SlackHandler();
