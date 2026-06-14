import { env } from "@/env";

import type { NotificationPayload } from "./types";

type NotificationType = NotificationPayload["type"];

interface SessionTemplateContext {
  channels: NotificationPayload["channels"];
  formatTitle: (title: string, type: NotificationType) => string;
  formatMessage: (message: string) => string;
  sessionUrl: (sessionId: string) => string;
}

function createSharedSessionTemplates(ctx: SessionTemplateContext) {
  return {
    sessionCreated: (sessionId: string, title: string, repoName: string): NotificationPayload => ({
      type: "info",
      title: ctx.formatTitle("New Session Started", "info"),
      message: ctx.formatMessage(`Jules is working on "${title}" in ${repoName}`),
      channels: ctx.channels,
      data: {
        sessionId,
        buttons: [{ text: "View Session", url: ctx.sessionUrl(sessionId) }],
      },
    }),

    sessionCompleted: (sessionId: string, title: string, prUrl?: string): NotificationPayload => ({
      type: "success",
      title: ctx.formatTitle("Session Completed", "success"),
      message: ctx.formatMessage(
        `Jules finished working on "${title}"${prUrl ? " and created a PR" : ""}`,
      ),
      channels: ctx.channels,
      data: {
        sessionId,
        prUrl,
        buttons: prUrl
          ? [
              { text: "View PR", url: prUrl },
              { text: "View Session", url: ctx.sessionUrl(sessionId) },
            ]
          : [{ text: "View Session", url: ctx.sessionUrl(sessionId) }],
      },
    }),

    sessionFailed: (sessionId: string, title: string, error: string): NotificationPayload => ({
      type: "error",
      title: ctx.formatTitle("Session Failed", "error"),
      message: ctx.formatMessage(`Jules encountered an error working on "${title}": ${error}`),
      channels: ctx.channels,
      data: {
        sessionId,
        buttons: [
          { text: "View Session", url: ctx.sessionUrl(sessionId) },
          {
            text: "Retry",
            url: `${ctx.sessionUrl(sessionId)}?action=retry`,
            style: "primary" as const,
          },
        ],
      },
    }),

    approvalRequired: (
      sessionId: string,
      title: string,
      planSummary: string,
    ): NotificationPayload => ({
      type: "warning",
      title: ctx.formatTitle("Plan Approval Required", "warning"),
      message: ctx.formatMessage(
        `Jules is waiting for approval on "${title}"\n\n*Plan:*\n${planSummary}`,
      ),
      channels: ctx.channels,
      data: {
        sessionId,
        buttons: [
          {
            text: "Approve Plan",
            url: `${ctx.sessionUrl(sessionId)}?action=approve`,
            style: "primary" as const,
          },
          { text: "View Details", url: ctx.sessionUrl(sessionId) },
        ],
      },
    }),
  };
}

const slackSessionTemplates = createSharedSessionTemplates({
  channels: ["slack"],
  formatTitle: (title) => title,
  formatMessage: (message) => message,
  sessionUrl: (sessionId) => `/sessions/${sessionId}`,
});

const discordSessionTemplates = createSharedSessionTemplates({
  channels: ["discord"],
  formatTitle: (title, type) => {
    const emoji =
      type === "success" ? "✅" : type === "error" ? "❌" : type === "warning" ? "⏳" : "🤖";
    return `${emoji} ${title}`;
  },
  formatMessage: (message) => message.replace(/\*([^*]+)\*/g, "**$1**"),
  sessionUrl: (sessionId) => `${env.NEXT_PUBLIC_APP_URL}/sessions/${sessionId}`,
});

export const slackTemplates = {
  ...slackSessionTemplates,
  deploymentFailed: (
    platform: string,
    projectName: string,
    error: string,
    sessionId?: string,
  ): NotificationPayload => ({
    type: "error",
    title: `${platform} Deployment Failed`,
    message: `Deployment for ${projectName} failed: ${error}${sessionId ? "\n\nJules is working on a fix." : ""}`,
    channels: ["slack"],
    data: {
      sessionId,
      buttons: sessionId
        ? [{ text: "View Fix Session", url: `/sessions/${sessionId}` }]
        : [],
    },
  }),
};

export const discordTemplates = {
  ...discordSessionTemplates,
  sessionFailed: (sessionId: string, title: string, error: string): NotificationPayload => ({
    type: "error",
    title: "❌ Session Failed",
    message: `Jules encountered an error on **${title}**\n\n\`\`\`${error}\`\`\``,
    channels: ["discord"],
    data: {
      sessionId,
      buttons: [{ text: "View Session", url: `${env.NEXT_PUBLIC_APP_URL}/sessions/${sessionId}` }],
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
        { text: "Review & Approve", url: `${env.NEXT_PUBLIC_APP_URL}/sessions/${sessionId}` },
      ],
    },
  }),
  ciFailure: (
    repoName: string,
    workflowName: string,
    branch: string,
    sessionId?: string,
  ): NotificationPayload => ({
    type: "error",
    title: "🔴 CI Failed",
    message: `**${workflowName}** failed on \`${repoName}\` (${branch})${sessionId ? "\n\nJules is working on a fix!" : ""}`,
    channels: ["discord"],
    data: {
      sessionId,
      buttons: sessionId
        ? [{ text: "View Fix", url: `${env.NEXT_PUBLIC_APP_URL}/sessions/${sessionId}` }]
        : [],
    },
  }),
  vulnerabilityDetected: (
    packageName: string,
    severity: string,
    repoName: string,
  ): NotificationPayload => ({
    type: severity === "critical" || severity === "high" ? "error" : "warning",
    title: `🔒 Security Vulnerability: ${severity.toUpperCase()}`,
    message: `Found vulnerability in **${packageName}** in \`${repoName}\``,
    channels: ["discord"],
    data: {},
  }),
};
