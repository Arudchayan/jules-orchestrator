// Visual Regression Testing Integration
// Integrates with Percy, Chromatic, and similar tools

import type { IntegrationHandler, IntegrationEvent, AutoFixRequest } from "../types";

export interface VisualDiff {
  snapshotId: string;
  name: string;
  url: string;
  status: "approved" | "rejected" | "pending" | "no_diff";
  diffPercentage?: number;
  baselineUrl?: string;
  diffUrl?: string;
  width: number;
  browser: string;
}

export interface VisualBuild {
  id: string;
  buildNumber: number;
  branch: string;
  commit: string;
  status: "pending" | "processing" | "finished" | "failed";
  totalSnapshots: number;
  approvedSnapshots: number;
  rejectedSnapshots: number;
  pendingSnapshots: number;
  url: string;
  createdAt: string;
  finishedAt?: string;
  diffs: VisualDiff[];
}

// Percy webhook payload
interface PercyWebhookPayload {
  event: "build:created" | "build:finished" | "build:approved" | "build:changes_requested";
  build: {
    id: string;
    "build-number": number;
    branch: string;
    "commit-sha": string;
    state: string;
    "total-snapshots": number;
    "total-snapshots-requesting-changes": number;
    "web-url": string;
  };
}

// Chromatic webhook payload
interface ChromaticWebhookPayload {
  event: "build" | "review";
  build: {
    id: string;
    number: number;
    branch: string;
    commit: string;
    status: string;
    changeCount: number;
    errorCount: number;
    webUrl: string;
  };
}

export class PercyHandler implements IntegrationHandler {
  type = "percy" as const;

  async validateConfig(config: Record<string, unknown>): Promise<boolean> {
    const token = config.token as string;
    if (!token) return false;

    try {
      const response = await fetch("https://percy.io/api/v1/user", {
        headers: {
          Authorization: `Token ${token}`,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  verifySignature(): boolean {
    // Percy uses token-based auth, no webhook signature
    return true;
  }

  async parseWebhook(
    payload: unknown,
    _headers: Record<string, string>
  ): Promise<IntegrationEvent | null> {
    const percyPayload = payload as PercyWebhookPayload;

    if (!percyPayload.event || !percyPayload.build) {
      return null;
    }

    // Only care about finished builds with changes
    if (percyPayload.event !== "build:changes_requested") {
      return null;
    }

    return {
      id: `percy-${percyPayload.build.id}`,
      type: "ci.failed", // Visual regression counts as CI failure
      source: "percy",
      timestamp: new Date().toISOString(),
      payload: percyPayload as unknown as Record<string, unknown>,
      metadata: {
        branch: percyPayload.build.branch,
        commit: percyPayload.build["commit-sha"],
        url: percyPayload.build["web-url"],
      },
    };
  }

  async createAutoFixRequest(event: IntegrationEvent): Promise<AutoFixRequest | null> {
    const payload = event.payload as unknown as PercyWebhookPayload;
    const build = payload.build;

    const changesCount = build["total-snapshots-requesting-changes"];

    if (changesCount === 0) {
      return null;
    }

    const prompt = `Fix visual regression issues detected by Percy:

Build: #${build["build-number"]}
Branch: ${build.branch}
Changes Detected: ${changesCount} snapshot(s) have visual differences

Percy Build URL: ${build["web-url"]}

Please:
1. Review the visual differences in Percy (link above)
2. Identify the CSS/component changes causing the regressions
3. Fix unintentional visual changes
4. Update snapshots if changes are intentional
5. Ensure consistent styling across browsers

Focus on:
- Layout shifts
- Color/typography changes
- Missing or broken elements
- Responsive design issues`;

    return {
      title: `Fix ${changesCount} visual regression(s)`,
      prompt,
      sourceId: `sources/percy-${build.id}`, // Would need mapping
      branch: build.branch,
      context: {
        relatedFiles: ["*.css", "*.scss", "*.tsx", "*.jsx"],
      },
      priority: changesCount > 5 ? "high" : "medium",
      triggeredBy: {
        source: "percy",
        event,
        variables: {
          buildId: build.id,
          buildNumber: build["build-number"],
          changesCount,
          buildUrl: build["web-url"],
        },
      },
    };
  }
}

// Chromatic handler
export class ChromaticHandler implements IntegrationHandler {
  type = "chromatic" as const;

  async validateConfig(config: Record<string, unknown>): Promise<boolean> {
    const projectToken = config.projectToken as string;
    return !!projectToken;
  }

  verifySignature(): boolean {
    return true;
  }

  async parseWebhook(
    payload: unknown,
    _headers: Record<string, string>
  ): Promise<IntegrationEvent | null> {
    const chromaticPayload = payload as ChromaticWebhookPayload;

    if (!chromaticPayload.event || !chromaticPayload.build) {
      return null;
    }

    // Only care about builds with changes
    if (chromaticPayload.build.changeCount === 0) {
      return null;
    }

    return {
      id: `chromatic-${chromaticPayload.build.id}`,
      type: "ci.failed",
      source: "chromatic",
      timestamp: new Date().toISOString(),
      payload: chromaticPayload as unknown as Record<string, unknown>,
      metadata: {
        branch: chromaticPayload.build.branch,
        commit: chromaticPayload.build.commit,
        url: chromaticPayload.build.webUrl,
      },
    };
  }

  async createAutoFixRequest(event: IntegrationEvent): Promise<AutoFixRequest | null> {
    const payload = event.payload as unknown as ChromaticWebhookPayload;
    const build = payload.build;

    const prompt = `Fix visual regression issues detected by Chromatic:

Build: #${build.number}
Branch: ${build.branch}
Visual Changes: ${build.changeCount}
${build.errorCount > 0 ? `Errors: ${build.errorCount}` : ""}

Chromatic Build URL: ${build.webUrl}

Please:
1. Review the visual changes in Chromatic
2. Fix any unintentional UI changes
3. Update stories if changes are intentional
4. Ensure Storybook components render correctly`;

    return {
      title: `Fix ${build.changeCount} visual change(s)`,
      prompt,
      sourceId: `sources/chromatic-${build.id}`,
      branch: build.branch,
      context: {},
      priority: build.changeCount > 10 ? "high" : "medium",
      triggeredBy: {
        source: "chromatic",
        event,
        variables: {
          buildId: build.id,
          buildNumber: build.number,
          changeCount: build.changeCount,
        },
      },
    };
  }
}

export const percyHandler = new PercyHandler();
export const chromaticHandler = new ChromaticHandler();

export const visualRegressionService = {
  percy: percyHandler,
  chromatic: chromaticHandler,
};
