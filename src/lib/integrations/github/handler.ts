import { env } from "@/env";
// GitHub Integration Handler (Issues, Actions, Dependabot)
import type {
  IntegrationHandler,
  IntegrationEvent,
  AutoFixRequest,
} from "../types";
import { verifyHmacSignature, buildAutoFixPrompt, parseErrorLogs } from "../utils";
import { env } from "@/env";
import { logger } from "@/lib/logger";

interface GitHubWorkflowRunPayload {
  action: "completed" | "requested" | "in_progress";
  workflow_run: {
    id: number;
    name: string;
    head_branch: string;
    head_sha: string;
    status: string;
    conclusion: "success" | "failure" | "cancelled" | "skipped" | null;
    html_url: string;
    jobs_url: string;
    logs_url: string;
    run_attempt: number;
  };
  repository: {
    id: number;
    name: string;
    full_name: string;
    owner: {
      login: string;
    };
  };
}

interface GitHubIssuePayload {
  action: "opened" | "edited" | "closed" | "assigned" | "labeled";
  issue: {
    id: number;
    number: number;
    title: string;
    body: string;
    html_url: string;
    labels: Array<{ name: string }>;
    state: string;
    assignee?: { login: string };
  };
  repository: {
    id: number;
    name: string;
    full_name: string;
    owner: {
      login: string;
    };
  };
}

interface GitHubDependabotAlertPayload {
  action: "created" | "dismissed" | "fixed" | "reintroduced";
  alert: {
    number: number;
    state: string;
    security_advisory: {
      ghsa_id: string;
      summary: string;
      description: string;
      severity: "low" | "medium" | "high" | "critical";
    };
    security_vulnerability: {
      package: {
        name: string;
        ecosystem: string;
      };
      vulnerable_version_range: string;
      first_patched_version?: {
        identifier: string;
      };
    };
  };
  repository: {
    id: number;
    name: string;
    full_name: string;
    owner: {
      login: string;
    };
  };
}

class GitHubActionsHandler implements IntegrationHandler {
  type = "github_actions" as const;

  async validateConfig(config: Record<string, unknown>): Promise<boolean> {
    const token = config.token as string;
    if (!token) return false;

    try {
      const response = await fetch("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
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
    headers: Record<string, string>
  ): Promise<IntegrationEvent | null> {
    const eventType = headers["x-github-event"];

    if (eventType === "workflow_run") {
      return this.parseWorkflowRun(payload as GitHubWorkflowRunPayload);
    }

    if (eventType === "issues") {
      return this.parseIssue(payload as GitHubIssuePayload);
    }

    if (eventType === "dependabot_alert") {
      return this.parseDependabotAlert(payload as GitHubDependabotAlertPayload);
    }

    return null;
  }

  private parseWorkflowRun(payload: GitHubWorkflowRunPayload): IntegrationEvent | null {
    if (payload.action !== "completed") return null;

    const run = payload.workflow_run;
    const repo = payload.repository;

    let eventType: IntegrationEvent["type"];
    if (run.conclusion === "failure") {
      eventType = "ci.failed";
    } else if (run.conclusion === "success") {
      eventType = "ci.completed";
    } else {
      return null;
    }

    return {
      id: `gh-run-${run.id}`,
      type: eventType,
      source: "github_actions",
      timestamp: new Date().toISOString(),
      payload: payload as unknown as Record<string, unknown>,
      metadata: {
        repoOwner: repo.owner.login,
        repoName: repo.name,
        branch: run.head_branch,
        commit: run.head_sha,
        url: run.html_url,
      },
    };
  }

  private parseIssue(payload: GitHubIssuePayload): IntegrationEvent | null {
    const issue = payload.issue;
    const repo = payload.repository;

    let eventType: IntegrationEvent["type"];
    switch (payload.action) {
      case "opened":
        eventType = "issue.created";
        break;
      case "edited":
      case "labeled":
        eventType = "issue.updated";
        break;
      case "assigned":
        eventType = "issue.assigned";
        break;
      default:
        return null;
    }

    return {
      id: `gh-issue-${issue.id}`,
      type: eventType,
      source: "github_issues",
      timestamp: new Date().toISOString(),
      payload: payload as unknown as Record<string, unknown>,
      metadata: {
        repoOwner: repo.owner.login,
        repoName: repo.name,
        url: issue.html_url,
      },
    };
  }

  private parseDependabotAlert(payload: GitHubDependabotAlertPayload): IntegrationEvent | null {
    if (payload.action !== "created") return null;

    const alert = payload.alert;
    const repo = payload.repository;

    return {
      id: `gh-vuln-${alert.number}`,
      type: "vulnerability.detected",
      source: "dependabot",
      timestamp: new Date().toISOString(),
      payload: payload as unknown as Record<string, unknown>,
      metadata: {
        repoOwner: repo.owner.login,
        repoName: repo.name,
      },
    };
  }

  async createAutoFixRequest(event: IntegrationEvent): Promise<AutoFixRequest | null> {
    if (event.type === "ci.failed") {
      return this.createCIFixRequest(event);
    }

    if (event.type === "issue.created") {
      return this.createIssueFixRequest(event);
    }

    if (event.type === "vulnerability.detected") {
      return this.createVulnerabilityFixRequest(event);
    }

    return null;
  }

  private async createCIFixRequest(event: IntegrationEvent): Promise<AutoFixRequest> {
    const payload = event.payload as unknown as GitHubWorkflowRunPayload;
    const run = payload.workflow_run;
    const repo = payload.repository;

    // Fetch job logs (would need GitHub token)
    let errorLogs = "";
    try {
      errorLogs = await this.fetchWorkflowLogs(
        repo.owner.login,
        repo.name,
        run.id.toString()
      );
    } catch (e) {
      logger.error({ err: e }, "Failed to fetch GitHub Actions logs:");
    }

    const parsedError = parseErrorLogs(errorLogs);

    const prompt = buildAutoFixPrompt({
      errorType: "GitHub Actions CI failure",
      errorMessage: `Workflow "${run.name}" failed`,
      buildOutput: errorLogs,
      stackTrace: parsedError.stackTrace,
      file: parsedError.file,
    });

    return {
      title: `Fix CI: ${run.name} failed`,
      prompt,
      sourceId: `sources/${repo.owner.login}/${repo.name}`,
      branch: run.head_branch,
      context: {
        errorLogs,
        buildOutput: errorLogs,
        previousAttempts: run.run_attempt - 1,
      },
      priority: "high",
      triggeredBy: {
        source: "github_actions",
        event,
        variables: {
          runId: run.id,
          workflowName: run.name,
          runUrl: run.html_url,
        },
      },
    };
  }

  private async createIssueFixRequest(event: IntegrationEvent): Promise<AutoFixRequest | null> {
    const payload = event.payload as unknown as GitHubIssuePayload;
    const issue = payload.issue;
    const repo = payload.repository;

    // Check if issue has a "jules" or "auto-fix" label
    const hasJulesLabel = issue.labels.some(
      (l) => l.name.toLowerCase() === "jules" || l.name.toLowerCase() === "auto-fix"
    );

    if (!hasJulesLabel) return null;

    const prompt = `Fix the following issue:

Title: ${issue.title}

Description:
${issue.body}

Please analyze this issue, understand the problem, and implement a fix. Make sure to:
1. Address all points mentioned in the issue
2. Write clean, maintainable code
3. Add tests if appropriate
4. Update documentation if needed`;

    return {
      title: `Fix issue #${issue.number}: ${issue.title.slice(0, 50)}`,
      prompt,
      sourceId: `sources/${repo.owner.login}/${repo.name}`,
      context: {},
      priority: "medium",
      triggeredBy: {
        source: "github_issues",
        event,
        variables: {
          issueNumber: issue.number,
          issueUrl: issue.html_url,
        },
      },
    };
  }

  private async createVulnerabilityFixRequest(event: IntegrationEvent): Promise<AutoFixRequest> {
    const payload = event.payload as unknown as GitHubDependabotAlertPayload;
    const alert = payload.alert;
    const repo = payload.repository;

    const vuln = alert.security_vulnerability;
    const advisory = alert.security_advisory;

    const prompt = `Fix the following security vulnerability:

Package: ${vuln.package.name} (${vuln.package.ecosystem})
Vulnerable versions: ${vuln.vulnerable_version_range}
${vuln.first_patched_version ? `Fixed in: ${vuln.first_patched_version.identifier}` : ""}

Severity: ${advisory.severity.toUpperCase()}

Summary: ${advisory.summary}

Description:
${advisory.description}

Please update the dependency to a safe version. Make sure to:
1. Update the package to the recommended version
2. Run tests to ensure nothing breaks
3. Check for any breaking changes in the changelog
4. Update any code that uses deprecated APIs if necessary`;

    return {
      title: `Security: Fix ${vuln.package.name} vulnerability`,
      prompt,
      sourceId: `sources/${repo.owner.login}/${repo.name}`,
      context: {
        relatedFiles: ["package.json", "package-lock.json", "yarn.lock"],
      },
      priority: advisory.severity === "critical" ? "critical" : "high",
      triggeredBy: {
        source: "dependabot",
        event,
        variables: {
          alertNumber: alert.number,
          packageName: vuln.package.name,
          severity: advisory.severity,
        },
      },
    };
  }

  private async fetchWorkflowLogs(owner: string, repo: string, runId: string): Promise<string> {
    const emptyLogs = String();
    const token = env.GITHUB_TOKEN;
    if (!token) return emptyLogs;

    const parsedRunId = Number.parseInt(runId, 10);
    if (Number.isNaN(parsedRunId)) return emptyLogs;

    try {
      const client = createGitHubClient(token);
      const buffer = await client.getWorkflowRunLogs(owner, repo, parsedRunId);
      const text = new TextDecoder("utf-8", { fatal: false }).decode(buffer);
      return text.replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "").trim();
    } catch {
      return emptyLogs;
    }
  }
}

// Factory function to create GitHub API client
export function createGitHubClient(token: string) {
  const baseUrl = "https://api.github.com";

  async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${baseUrl}${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status}`);
    }

    return response.json();
  }

  return {
    // Get current user
    async getUser() {
      return request<{ id: number; login: string; name: string }>("/user");
    },

    // List repos
    async listRepos(page = 1, perPage = 30) {
      return request<Array<{ id: number; name: string; full_name: string; private: boolean }>>(
        `/user/repos?page=${page}&per_page=${perPage}`
      );
    },

    // Get workflow runs
    async getWorkflowRuns(owner: string, repo: string, workflowId?: string) {
      const path = workflowId
        ? `/repos/${owner}/${repo}/actions/workflows/${workflowId}/runs`
        : `/repos/${owner}/${repo}/actions/runs`;
      return request<{
        workflow_runs: Array<{
          id: number;
          name: string;
          status: string;
          conclusion: string;
          html_url: string;
        }>;
      }>(path);
    },

    // Get workflow run logs
    async getWorkflowRunLogs(owner: string, repo: string, runId: number) {
      const response = await fetch(
        `${baseUrl}/repos/${owner}/${repo}/actions/runs/${runId}/logs`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
          },
        }
      );
      if (!response.ok) {
        throw new Error(`Failed to fetch logs: ${response.status}`);
      }
      return response.arrayBuffer();
    },

    // Get issues
    async getIssues(owner: string, repo: string, state: "open" | "closed" | "all" = "open") {
      return request<
        Array<{
          id: number;
          number: number;
          title: string;
          body: string;
          state: string;
          labels: Array<{ name: string }>;
        }>
      >(`/repos/${owner}/${repo}/issues?state=${state}`);
    },

    // Create issue comment
    async createIssueComment(owner: string, repo: string, issueNumber: number, body: string) {
      return request<{ id: number; html_url: string }>(
        `/repos/${owner}/${repo}/issues/${issueNumber}/comments`,
        {
          method: "POST",
          body: JSON.stringify({ body }),
        }
      );
    },

    // Get Dependabot alerts
    async getDependabotAlerts(owner: string, repo: string) {
      return request<
        Array<{
          number: number;
          state: string;
          security_advisory: { severity: string; summary: string };
          security_vulnerability: { package: { name: string } };
        }>
      >(`/repos/${owner}/${repo}/dependabot/alerts`);
    },
  };
}

export const githubActionsHandler = new GitHubActionsHandler();
