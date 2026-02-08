// Sentry Integration Handler
import type { IntegrationHandler, IntegrationEvent, AutoFixRequest } from "../types";
import { verifyHmacSignature, buildAutoFixPrompt, truncate } from "../utils";

interface SentryIssuePayload {
  action: "created" | "resolved" | "assigned" | "ignored";
  data: {
    issue: {
      id: string;
      title: string;
      culprit: string;
      shortId: string;
      project: {
        id: string;
        name: string;
        slug: string;
      };
      metadata: {
        type?: string;
        value?: string;
        filename?: string;
        function?: string;
      };
      count: number;
      userCount: number;
      firstSeen: string;
      lastSeen: string;
      level: "fatal" | "error" | "warning" | "info" | "debug";
      status: string;
      platform: string;
    };
    event?: {
      eventID: string;
      message?: string;
      platform: string;
      datetime: string;
      tags: Array<{ key: string; value: string }>;
      contexts?: {
        browser?: { name: string; version: string };
        os?: { name: string; version: string };
        runtime?: { name: string; version: string };
      };
      exception?: {
        values: Array<{
          type: string;
          value: string;
          stacktrace?: {
            frames: Array<{
              filename: string;
              function: string;
              lineno: number;
              colno: number;
              absPath: string;
              context?: Array<[number, string]>;
            }>;
          };
        }>;
      };
    };
  };
  installation?: {
    uuid: string;
  };
}

export class SentryHandler implements IntegrationHandler {
  type = "sentry" as const;

  async validateConfig(config: Record<string, unknown>): Promise<boolean> {
    const token = config.authToken as string;
    const orgSlug = config.organization as string;

    if (!token || !orgSlug) return false;

    try {
      const response = await fetch(`https://sentry.io/api/0/organizations/${orgSlug}/`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  verifySignature(payload: string, signature: string, secret: string): boolean {
    return verifyHmacSignature(payload, signature, secret, "sha256");
  }

  async parseWebhook(
    payload: unknown,
    _headers: Record<string, string>
  ): Promise<IntegrationEvent | null> {
    const sentryPayload = payload as SentryIssuePayload;

    if (!sentryPayload.action || !sentryPayload.data?.issue) {
      return null;
    }

    const issue = sentryPayload.data.issue;
    let eventType: IntegrationEvent["type"];

    switch (sentryPayload.action) {
      case "created":
        eventType = "error.new";
        break;
      case "resolved":
        // Might be reopened/regressed
        eventType = "error.regression";
        break;
      default:
        return null;
    }

    // Determine if this is a spike based on count
    if (issue.count > 100) {
      eventType = "error.spike";
    }

    return {
      id: `sentry-${issue.id}`,
      type: eventType,
      source: "sentry",
      timestamp: new Date().toISOString(),
      payload: sentryPayload as unknown as Record<string, unknown>,
      metadata: {
        url: `https://sentry.io/issues/${issue.id}/`,
      },
    };
  }

  async createAutoFixRequest(event: IntegrationEvent): Promise<AutoFixRequest | null> {
    const payload = event.payload as unknown as SentryIssuePayload;
    const issue = payload.data.issue;
    const eventData = payload.data.event;

    // Extract exception details
    let errorType = issue.metadata.type || issue.title;
    let errorMessage = issue.metadata.value || issue.culprit;
    let stackTrace = "";
    let file = issue.metadata.filename;

    if (eventData?.exception?.values?.[0]) {
      const exception = eventData.exception.values[0];
      errorType = exception.type;
      errorMessage = exception.value;

      if (exception.stacktrace?.frames) {
        // Sentry frames are in reverse order (most recent last)
        const relevantFrames = exception.stacktrace.frames
          .filter((f) => !f.filename.includes("node_modules"))
          .slice(-10);

        stackTrace = relevantFrames
          .map((f) => {
            let frame = `  at ${f.function || "<anonymous>"} (${f.filename}:${f.lineno}:${f.colno})`;
            if (f.context) {
              const contextLines = f.context
                .map(([lineNo, code]) => `    ${lineNo}: ${code}`)
                .join("\n");
              frame += `\n${contextLines}`;
            }
            return frame;
          })
          .reverse()
          .join("\n");

        // Get the most likely source file
        const appFrame = relevantFrames.find((f) => !f.absPath.includes("node_modules"));
        if (appFrame) {
          file = appFrame.absPath || appFrame.filename;
        }
      }
    }

    const prompt = buildAutoFixPrompt({
      errorType: `Sentry Error: ${errorType}`,
      errorMessage,
      stackTrace,
      file,
    });

    // Add Sentry-specific context
    const enhancedPrompt = `${prompt}

Additional context from Sentry:
- Error occurred ${issue.count} times
- Affected ${issue.userCount} users
- First seen: ${issue.firstSeen}
- Platform: ${issue.platform}
- Project: ${issue.project.name}

${eventData?.contexts?.runtime ? `Runtime: ${eventData.contexts.runtime.name} ${eventData.contexts.runtime.version}` : ""}
${eventData?.contexts?.browser ? `Browser: ${eventData.contexts.browser.name} ${eventData.contexts.browser.version}` : ""}`;

    // The source ID would need to be mapped from Sentry project to Jules source
    // This could be configured in the integration settings
    const sourceId = `sources/${issue.project.slug}`;

    return {
      title: `Fix Sentry error: ${truncate(errorMessage, 50)}`,
      prompt: enhancedPrompt,
      sourceId,
      context: {
        errorLogs: errorMessage,
        stackTrace,
        relatedFiles: file ? [file] : [],
        previousAttempts: 0,
      },
      priority: issue.level === "fatal" ? "critical" : "high",
      triggeredBy: {
        source: "sentry",
        event,
        variables: {
          issueId: issue.id,
          shortId: issue.shortId,
          projectSlug: issue.project.slug,
          errorCount: issue.count,
          userCount: issue.userCount,
        },
      },
    };
  }
}

// Factory function to create Sentry API client
export function createSentryClient(authToken: string, organization: string) {
  const baseUrl = "https://sentry.io/api/0";

  async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${baseUrl}${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${authToken}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`Sentry API error: ${response.status}`);
    }

    return response.json();
  }

  return {
    // Get organization details
    async getOrganization() {
      return request<{ id: string; slug: string; name: string }>(
        `/organizations/${organization}/`
      );
    },

    // List projects
    async listProjects() {
      return request<Array<{ id: string; slug: string; name: string; platform: string }>>(
        `/organizations/${organization}/projects/`
      );
    },

    // List issues
    async listIssues(projectSlug: string, query?: string) {
      const params = new URLSearchParams();
      if (query) params.set("query", query);
      return request<
        Array<{
          id: string;
          shortId: string;
          title: string;
          culprit: string;
          count: number;
          userCount: number;
          level: string;
        }>
      >(`/projects/${organization}/${projectSlug}/issues/?${params}`);
    },

    // Get issue details
    async getIssue(issueId: string) {
      return request<{
        id: string;
        title: string;
        metadata: { type: string; value: string };
        count: number;
        userCount: number;
      }>(`/issues/${issueId}/`);
    },

    // Get latest event for issue
    async getLatestEvent(issueId: string) {
      return request<{
        eventID: string;
        message: string;
        exception: {
          values: Array<{
            type: string;
            value: string;
            stacktrace: {
              frames: Array<{
                filename: string;
                function: string;
                lineno: number;
              }>;
            };
          }>;
        };
      }>(`/issues/${issueId}/events/latest/`);
    },

    // Resolve issue
    async resolveIssue(issueId: string) {
      return request<{ id: string; status: string }>(`/issues/${issueId}/`, {
        method: "PUT",
        body: JSON.stringify({ status: "resolved" }),
      });
    },

    // Add comment to issue
    async addComment(issueId: string, text: string) {
      return request<{ id: string; text: string }>(`/issues/${issueId}/comments/`, {
        method: "POST",
        body: JSON.stringify({ text }),
      });
    },
  };
}

export const sentryHandler = new SentryHandler();
