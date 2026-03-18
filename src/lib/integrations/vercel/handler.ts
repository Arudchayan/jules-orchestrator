import { env } from "@/env";
// Vercel Integration Handler
import type {
  IntegrationHandler,
  IntegrationEvent,
  AutoFixRequest,
  NotificationPayload,
} from "../types";
import { verifyHmacSignature, buildAutoFixPrompt, parseErrorLogs } from "../utils";
import { env } from "@/env";
import { logger } from "@/lib/logger";

interface VercelDeploymentPayload {
  id: string;
  name: string;
  url: string;
  type: "DEPLOYMENT_CREATED" | "DEPLOYMENT_READY" | "DEPLOYMENT_ERROR" | "DEPLOYMENT_CANCELED";
  createdAt: number;
  payload: {
    deployment: {
      id: string;
      name: string;
      url: string;
      inspectorUrl: string;
      meta: {
        githubCommitSha?: string;
        githubCommitMessage?: string;
        githubCommitRef?: string;
        githubRepo?: string;
        githubOrg?: string;
      };
    };
    project: {
      id: string;
      name: string;
    };
    team?: {
      id: string;
      name: string;
    };
    target?: "production" | "preview";
    error?: {
      message: string;
      code: string;
      step?: string;
    };
  };
}

class VercelHandler implements IntegrationHandler {
  type = "vercel" as const;

  async validateConfig(config: Record<string, unknown>): Promise<boolean> {
    const token = config.token as string;
    if (!token) return false;

    try {
      const response = await fetch("https://api.vercel.com/v2/user", {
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
    return verifyHmacSignature(payload, signature, secret, "sha1");
  }

  async parseWebhook(
    payload: unknown,
    _headers: Record<string, string>
  ): Promise<IntegrationEvent | null> {
    const vercelPayload = payload as VercelDeploymentPayload;

    if (!vercelPayload.type || !vercelPayload.payload) {
      return null;
    }

    const eventTypeMap: Record<string, IntegrationEvent["type"]> = {
      DEPLOYMENT_CREATED: "deployment.created",
      DEPLOYMENT_READY: "deployment.ready",
      DEPLOYMENT_ERROR: "deployment.error",
      DEPLOYMENT_CANCELED: "deployment.cancelled",
    };

    const eventType = eventTypeMap[vercelPayload.type];
    if (!eventType) return null;

    const deployment = vercelPayload.payload.deployment;
    const meta = deployment.meta || {};

    return {
      id: vercelPayload.id,
      type: eventType,
      source: "vercel",
      timestamp: new Date(vercelPayload.createdAt).toISOString(),
      payload: vercelPayload as unknown as Record<string, unknown>,
      metadata: {
        repoOwner: meta.githubOrg,
        repoName: meta.githubRepo,
        branch: meta.githubCommitRef,
        commit: meta.githubCommitSha,
        url: deployment.url,
      },
    };
  }

  async createAutoFixRequest(event: IntegrationEvent): Promise<AutoFixRequest | null> {
    if (event.type !== "deployment.error") {
      return null;
    }

    const payload = event.payload as unknown as VercelDeploymentPayload;
    const error = payload.payload.error;
    const deployment = payload.payload.deployment;
    const meta = deployment.meta || {};

    if (!error) return null;

    // Fetch detailed build logs from Vercel API
    let buildLogs = "";
    try {
      buildLogs = await this.fetchBuildLogs(deployment.id);
    } catch (e) {
      logger.error({ err: e }, "Failed to fetch Vercel build logs:");
    }

    const parsedError = parseErrorLogs(buildLogs || error.message);

    const prompt = buildAutoFixPrompt({
      errorType: "Vercel build failure",
      errorMessage: error.message,
      stackTrace: parsedError.stackTrace,
      buildOutput: buildLogs,
      file: parsedError.file,
    });

    // Construct the source ID (would need to be mapped from Vercel project to Jules source)
    const sourceId = `sources/${meta.githubOrg}/${meta.githubRepo}`;

    return {
      title: `Fix Vercel build: ${error.message.slice(0, 50)}`,
      prompt,
      sourceId,
      branch: meta.githubCommitRef,
      context: {
        errorLogs: buildLogs,
        buildOutput: error.message,
        previousAttempts: 0,
      },
      priority: "high",
      triggeredBy: {
        source: "vercel",
        event,
        variables: {
          deploymentId: deployment.id,
          deploymentUrl: deployment.url,
          inspectorUrl: deployment.inspectorUrl,
          projectName: payload.payload.project.name,
          errorCode: error.code,
          errorStep: error.step,
        },
      },
    };
  }

  private async fetchBuildLogs(deploymentId: string): Promise<string> {
    const emptyLogs = String();
    const token = env.VERCEL_TOKEN;
    if (!token) return emptyLogs;

    try {
      const client = createVercelClient(token);
      const { events } = await client.getDeploymentEvents(deploymentId);

      return events
        .map((event) => event.payload?.text || event.payload?.error?.message || "")
        .filter(Boolean)
        .join("\n");
    } catch {
      return emptyLogs;
    }
  }

  async sendNotification(_notification: NotificationPayload): Promise<void> {
    // Vercel doesn't receive notifications, this is handled by Slack/Discord/etc.
  }
}

// Factory function to create Vercel API client
export function createVercelClient(token: string) {
  const baseUrl = "https://api.vercel.com";

  async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${baseUrl}${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`Vercel API error: ${response.status}`);
    }

    return response.json();
  }

  return {
    // Get current user
    async getUser() {
      return request<{ user: { id: string; email: string; name: string } }>("/v2/user");
    },

    // List projects
    async listProjects(teamId?: string) {
      const url = teamId ? `/v9/projects?teamId=${teamId}` : "/v9/projects";
      return request<{ projects: Array<{ id: string; name: string; framework: string }> }>(url);
    },

    // Get project
    async getProject(projectId: string) {
      return request<{ id: string; name: string; framework: string }>(`/v9/projects/${projectId}`);
    },

    // List deployments
    async listDeployments(projectId?: string, limit = 20) {
      const params = new URLSearchParams({ limit: String(limit) });
      if (projectId) params.set("projectId", projectId);
      return request<{
        deployments: Array<{
          uid: string;
          name: string;
          url: string;
          state: string;
          createdAt: number;
          buildingAt?: number;
          ready?: number;
          error?: { message: string; code: string };
        }>;
      }>(`/v6/deployments?${params}`);
    },

    // Get deployment
    async getDeployment(deploymentId: string) {
      return request<{
        id: string;
        name: string;
        url: string;
        state: string;
        readyState: string;
        errorMessage?: string;
        errorCode?: string;
        errorStep?: string;
      }>(`/v13/deployments/${deploymentId}`);
    },

    // Get deployment events/logs
    async getDeploymentEvents(deploymentId: string) {
      return request<{
        events: Array<{
          type: string;
          created: number;
          payload: { text?: string; error?: { message: string } };
        }>;
      }>(`/v2/deployments/${deploymentId}/events`);
    },

    // Redeploy
    async redeploy(deploymentId: string) {
      return request<{ id: string; url: string }>(`/v13/deployments/${deploymentId}/redeploy`, {
        method: "POST",
      });
    },

    // Cancel deployment
    async cancelDeployment(deploymentId: string) {
      return request<{ id: string }>(`/v12/deployments/${deploymentId}/cancel`, {
        method: "PATCH",
      });
    },
  };
}

// Export singleton handler
export const vercelHandler = new VercelHandler();
