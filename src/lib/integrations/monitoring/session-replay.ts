// Session Replay Integration (LogRocket, FullStory, etc.)
// Provides context from user sessions to help debug issues

import type { IntegrationHandler, IntegrationEvent } from "../types";

export interface SessionReplayData {
  sessionId: string;
  sessionUrl: string;
  userId?: string;
  userEmail?: string;
  startTime: string;
  duration: number;
  pages: string[];
  events: Array<{
    type: "click" | "input" | "error" | "rage_click" | "custom";
    timestamp: string;
    target?: string;
    data?: Record<string, unknown>;
  }>;
  errors: Array<{
    message: string;
    stack?: string;
    timestamp: string;
    url: string;
  }>;
  frustrationScore?: number;
}

// LogRocket Integration
export class LogRocketHandler implements IntegrationHandler {
  type = "logrocket" as const;

  async validateConfig(config: Record<string, unknown>): Promise<boolean> {
    const apiKey = config.apiKey as string;
    const appId = config.appId as string;
    return !!apiKey && !!appId;
  }

  verifySignature(): boolean {
    return true;
  }

  async parseWebhook(
    payload: unknown,
    _headers: Record<string, string>
  ): Promise<IntegrationEvent | null> {
    const lrPayload = payload as {
      event: string;
      session: {
        id: string;
        url: string;
        user?: { email?: string };
      };
      error?: {
        message: string;
        stack: string;
      };
    };

    if (!lrPayload.event) return null;

    if (lrPayload.event === "error" && lrPayload.error) {
      return {
        id: `logrocket-${lrPayload.session.id}`,
        type: "error.new",
        source: "logrocket",
        timestamp: new Date().toISOString(),
        payload: lrPayload as unknown as Record<string, unknown>,
        metadata: {
          url: lrPayload.session.url,
        },
      };
    }

    return null;
  }

  async createAutoFixRequest(): Promise<null> {
    // Session replays provide context but don't directly trigger fixes
    return null;
  }
}

// FullStory Integration
export class FullStoryHandler implements IntegrationHandler {
  type = "fullstory" as const;

  async validateConfig(config: Record<string, unknown>): Promise<boolean> {
    const apiKey = config.apiKey as string;
    return !!apiKey;
  }

  verifySignature(): boolean {
    return true;
  }

  async parseWebhook(
    payload: unknown,
    _headers: Record<string, string>
  ): Promise<IntegrationEvent | null> {
    const fsPayload = payload as {
      type: string;
      session: {
        sessionId: string;
        fsUrl: string;
        userId?: string;
      };
      data?: Record<string, unknown>;
    };

    if (!fsPayload.type) return null;

    if (fsPayload.type === "rage_click" || fsPayload.type === "error") {
      return {
        id: `fullstory-${fsPayload.session.sessionId}`,
        type: fsPayload.type === "error" ? "error.new" : "error.spike",
        source: "fullstory",
        timestamp: new Date().toISOString(),
        payload: fsPayload as unknown as Record<string, unknown>,
        metadata: {
          url: fsPayload.session.fsUrl,
        },
      };
    }

    return null;
  }

  async createAutoFixRequest(): Promise<null> {
    return null;
  }
}

// Helper to enrich error context with session replay
export async function enrichErrorWithReplay(
  _errorId: string,
  _platform: "logrocket" | "fullstory",
  _apiKey: string
): Promise<SessionReplayData | null> {
  // This would fetch session data from the respective API
  // For now, return null as placeholder
  return null;
}

// Build prompt enhancement with session replay context
export function buildReplayContextPrompt(replayData: SessionReplayData): string {
  let context = `\n\n## User Session Context\n`;
  context += `Session Replay: ${replayData.sessionUrl}\n`;

  if (replayData.userId) {
    context += `User: ${replayData.userEmail || replayData.userId}\n`;
  }

  context += `Duration: ${Math.round(replayData.duration / 1000)}s\n`;
  context += `Pages visited: ${replayData.pages.join(" → ")}\n`;

  if (replayData.frustrationScore && replayData.frustrationScore > 50) {
    context += `\n⚠️ High frustration detected (score: ${replayData.frustrationScore})\n`;
  }

  if (replayData.events.length > 0) {
    const rageClicks = replayData.events.filter((e) => e.type === "rage_click");
    if (rageClicks.length > 0) {
      context += `\nRage clicks detected on: ${rageClicks.map((e) => e.target).join(", ")}\n`;
    }
  }

  if (replayData.errors.length > 0) {
    context += `\nErrors during session:\n`;
    for (const error of replayData.errors.slice(0, 3)) {
      context += `- ${error.message} at ${error.url}\n`;
    }
  }

  context += `\nWatch the full session replay to understand the user's experience and reproduce the issue.\n`;

  return context;
}

export const logrocketHandler = new LogRocketHandler();
export const fullstoryHandler = new FullStoryHandler();

export const sessionReplayService = {
  logrocket: logrocketHandler,
  fullstory: fullstoryHandler,
  enrichError: enrichErrorWithReplay,
  buildContextPrompt: buildReplayContextPrompt,
};
