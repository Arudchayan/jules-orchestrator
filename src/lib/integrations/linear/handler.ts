// Linear Integration Handler
import type { IntegrationHandler, IntegrationEvent, AutoFixRequest } from "../types";
import { verifyHmacSignature } from "../utils";

interface LinearIssuePayload {
  action: "create" | "update" | "remove";
  type: "Issue";
  data: {
    id: string;
    identifier: string;
    title: string;
    description?: string;
    priority: number;
    state: {
      id: string;
      name: string;
      type: string;
    };
    labels?: {
      nodes: Array<{ id: string; name: string }>;
    };
    team: {
      id: string;
      name: string;
      key: string;
    };
    assignee?: {
      id: string;
      name: string;
      email: string;
    };
    url: string;
  };
  url: string;
}

export class LinearHandler implements IntegrationHandler {
  type = "linear" as const;

  async validateConfig(config: Record<string, unknown>): Promise<boolean> {
    const apiKey = config.apiKey as string;
    if (!apiKey) return false;

    try {
      const response = await fetch("https://api.linear.app/graphql", {
        method: "POST",
        headers: {
          Authorization: apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: "{ viewer { id name } }",
        }),
      });
      const data = await response.json();
      return !data.errors;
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
    const linearPayload = payload as LinearIssuePayload;

    if (linearPayload.type !== "Issue") {
      return null;
    }

    const issue = linearPayload.data;
    let eventType: IntegrationEvent["type"];

    switch (linearPayload.action) {
      case "create":
        eventType = "issue.created";
        break;
      case "update":
        eventType = "issue.updated";
        break;
      default:
        return null;
    }

    return {
      id: `linear-${issue.id}`,
      type: eventType,
      source: "linear",
      timestamp: new Date().toISOString(),
      payload: linearPayload as unknown as Record<string, unknown>,
      metadata: {
        url: issue.url,
      },
    };
  }

  async createAutoFixRequest(event: IntegrationEvent): Promise<AutoFixRequest | null> {
    const payload = event.payload as unknown as LinearIssuePayload;
    const issue = payload.data;

    // Check if issue has a "jules" or "auto-fix" label
    const hasJulesLabel = issue.labels?.nodes.some(
      (l) => l.name.toLowerCase() === "jules" || l.name.toLowerCase() === "auto-fix"
    );

    if (!hasJulesLabel) return null;

    const prompt = `Fix the following issue from Linear:

Title: ${issue.title}
ID: ${issue.identifier}
Team: ${issue.team.name}

Description:
${issue.description || "No description provided"}

Please analyze this issue, understand the problem, and implement a fix. Make sure to:
1. Address all points mentioned in the issue
2. Write clean, maintainable code
3. Add tests if appropriate
4. Update documentation if needed`;

    // Map team to source - this would need configuration
    const sourceId = `sources/${issue.team.key}`;

    return {
      title: `Fix Linear issue ${issue.identifier}: ${issue.title.slice(0, 40)}`,
      prompt,
      sourceId,
      context: {},
      priority: issue.priority <= 1 ? "high" : issue.priority <= 2 ? "medium" : "low",
      triggeredBy: {
        source: "linear",
        event,
        variables: {
          issueId: issue.id,
          identifier: issue.identifier,
          teamKey: issue.team.key,
          url: issue.url,
        },
      },
    };
  }
}

// Linear GraphQL client
export function createLinearClient(apiKey: string) {
  async function query<T>(
    gql: string,
    variables: Record<string, unknown> = {}
  ): Promise<T> {
    const response = await fetch("https://api.linear.app/graphql", {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: gql, variables }),
    });

    const data = await response.json();
    if (data.errors) {
      throw new Error(data.errors[0].message);
    }
    return data.data;
  }

  return {
    // Get viewer info
    async getViewer() {
      return query<{ viewer: { id: string; name: string; email: string } }>(`
        query {
          viewer {
            id
            name
            email
          }
        }
      `);
    },

    // List teams
    async listTeams() {
      return query<{ teams: { nodes: Array<{ id: string; name: string; key: string }> } }>(`
        query {
          teams {
            nodes {
              id
              name
              key
            }
          }
        }
      `);
    },

    // List issues
    async listIssues(teamId: string, first = 50) {
      return query<{
        team: {
          issues: {
            nodes: Array<{
              id: string;
              identifier: string;
              title: string;
              description: string;
              state: { name: string };
              priority: number;
            }>;
          };
        };
      }>(
        `
        query($teamId: String!, $first: Int!) {
          team(id: $teamId) {
            issues(first: $first) {
              nodes {
                id
                identifier
                title
                description
                state { name }
                priority
              }
            }
          }
        }
      `,
        { teamId, first }
      );
    },

    // Create issue comment
    async createComment(issueId: string, body: string) {
      return query<{ commentCreate: { success: boolean; comment: { id: string } } }>(
        `
        mutation($issueId: String!, $body: String!) {
          commentCreate(input: { issueId: $issueId, body: $body }) {
            success
            comment {
              id
            }
          }
        }
      `,
        { issueId, body }
      );
    },

    // Update issue state
    async updateIssueState(issueId: string, stateId: string) {
      return query<{ issueUpdate: { success: boolean } }>(
        `
        mutation($issueId: String!, $stateId: String!) {
          issueUpdate(id: $issueId, input: { stateId: $stateId }) {
            success
          }
        }
      `,
        { issueId, stateId }
      );
    },
  };
}

export const linearHandler = new LinearHandler();
