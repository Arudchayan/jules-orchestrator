// Jira Integration Handler
import type { IntegrationHandler, IntegrationEvent, AutoFixRequest } from "../types";

interface JiraIssuePayload {
  webhookEvent: "jira:issue_created" | "jira:issue_updated";
  issue: {
    id: string;
    key: string;
    self: string;
    fields: {
      summary: string;
      description?: string;
      issuetype: { name: string };
      priority?: { name: string };
      status: { name: string };
      labels: string[];
      project: {
        id: string;
        key: string;
        name: string;
      };
      assignee?: {
        displayName: string;
        emailAddress: string;
      };
    };
  };
}

export class JiraHandler implements IntegrationHandler {
  type = "jira" as const;

  async validateConfig(config: Record<string, unknown>): Promise<boolean> {
    const email = config.email as string;
    const apiToken = config.apiToken as string;
    const domain = config.domain as string;

    if (!email || !apiToken || !domain) return false;

    try {
      const auth = Buffer.from(`${email}:${apiToken}`).toString("base64");
      const response = await fetch(`https://${domain}/rest/api/3/myself`, {
        headers: {
          Authorization: `Basic ${auth}`,
          Accept: "application/json",
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  verifySignature(): boolean {
    // Jira uses IP whitelisting or JWT, not HMAC
    return true;
  }

  async parseWebhook(
    payload: unknown,
    _headers: Record<string, string>
  ): Promise<IntegrationEvent | null> {
    const jiraPayload = payload as JiraIssuePayload;

    if (!jiraPayload.webhookEvent || !jiraPayload.issue) {
      return null;
    }

    const issue = jiraPayload.issue;
    let eventType: IntegrationEvent["type"];

    switch (jiraPayload.webhookEvent) {
      case "jira:issue_created":
        eventType = "issue.created";
        break;
      case "jira:issue_updated":
        eventType = "issue.updated";
        break;
      default:
        return null;
    }

    return {
      id: `jira-${issue.id}`,
      type: eventType,
      source: "jira",
      timestamp: new Date().toISOString(),
      payload: jiraPayload as unknown as Record<string, unknown>,
      metadata: {
        url: issue.self,
      },
    };
  }

  async createAutoFixRequest(event: IntegrationEvent): Promise<AutoFixRequest | null> {
    const payload = event.payload as unknown as JiraIssuePayload;
    const issue = payload.issue;
    const fields = issue.fields;

    // Check if issue has a "jules" or "auto-fix" label
    const hasJulesLabel = fields.labels.some(
      (l) => l.toLowerCase() === "jules" || l.toLowerCase() === "auto-fix"
    );

    if (!hasJulesLabel) return null;

    const prompt = `Fix the following Jira issue:

Title: ${fields.summary}
Key: ${issue.key}
Type: ${fields.issuetype.name}
Project: ${fields.project.name}

Description:
${fields.description || "No description provided"}

Please analyze this issue, understand the problem, and implement a fix. Make sure to:
1. Address all points mentioned in the issue
2. Write clean, maintainable code
3. Add tests if appropriate
4. Update documentation if needed`;

    // Map project to source - this would need configuration
    const sourceId = `sources/${fields.project.key.toLowerCase()}`;

    const priorityMap: Record<string, "low" | "medium" | "high" | "critical"> = {
      Highest: "critical",
      High: "high",
      Medium: "medium",
      Low: "low",
      Lowest: "low",
    };

    return {
      title: `Fix Jira ${issue.key}: ${fields.summary.slice(0, 40)}`,
      prompt,
      sourceId,
      context: {},
      priority: priorityMap[fields.priority?.name || "Medium"] || "medium",
      triggeredBy: {
        source: "jira",
        event,
        variables: {
          issueId: issue.id,
          issueKey: issue.key,
          projectKey: fields.project.key,
        },
      },
    };
  }
}

// Jira REST API client
export function createJiraClient(email: string, apiToken: string, domain: string) {
  const auth = Buffer.from(`${email}:${apiToken}`).toString("base64");
  const baseUrl = `https://${domain}/rest/api/3`;

  async function request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const response = await fetch(`${baseUrl}${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Basic ${auth}`,
        Accept: "application/json",
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`Jira API error: ${response.status}`);
    }

    return response.json();
  }

  return {
    // Get current user
    async getMyself() {
      return request<{ accountId: string; displayName: string; emailAddress: string }>(
        "/myself"
      );
    },

    // List projects
    async listProjects() {
      return request<Array<{ id: string; key: string; name: string }>>("/project");
    },

    // Search issues
    async searchIssues(jql: string, maxResults = 50) {
      return request<{
        issues: Array<{
          id: string;
          key: string;
          fields: {
            summary: string;
            description: string;
            status: { name: string };
          };
        }>;
      }>(`/search?jql=${encodeURIComponent(jql)}&maxResults=${maxResults}`);
    },

    // Get issue
    async getIssue(issueKey: string) {
      return request<{
        id: string;
        key: string;
        fields: {
          summary: string;
          description: string;
          status: { name: string };
          priority: { name: string };
        };
      }>(`/issue/${issueKey}`);
    },

    // Add comment
    async addComment(issueKey: string, body: string) {
      return request<{ id: string }>(`/issue/${issueKey}/comment`, {
        method: "POST",
        body: JSON.stringify({
          body: {
            type: "doc",
            version: 1,
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: body }],
              },
            ],
          },
        }),
      });
    },

    // Transition issue
    async transitionIssue(issueKey: string, transitionId: string) {
      return request<void>(`/issue/${issueKey}/transitions`, {
        method: "POST",
        body: JSON.stringify({ transition: { id: transitionId } }),
      });
    },
  };
}

export const jiraHandler = new JiraHandler();
