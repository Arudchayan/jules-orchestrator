// Preview Environment Manager
// Manages preview/staging deployments for PRs

import prisma from "@/lib/db";
import { createVercelClient } from "./vercel/handler";

export interface PreviewEnvironment {
  id: string;
  platform: "vercel" | "netlify" | "railway" | "render";
  projectId: string;
  prNumber: number;
  url: string;
  status: "building" | "ready" | "error" | "deleted";
  branch: string;
  commit: string;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
}

export interface PreviewConfig {
  platform: "vercel" | "netlify" | "railway" | "render";
  projectId: string;
  autoDelete: boolean;
  deleteAfterHours: number;
  runE2ETests: boolean;
  notifyOnReady: boolean;
}

// Create preview environment
export async function createPreviewEnvironment(
  config: PreviewConfig,
  prInfo: {
    number: number;
    branch: string;
    commit: string;
    title: string;
  }
): Promise<PreviewEnvironment | null> {
  // For Vercel, deployments are automatic on PR
  // We just need to track them
  if (config.platform === "vercel") {
    // Store tracking record
    const preview = await prisma.deployment.create({
      data: {
        watchId: config.projectId,
        externalId: `pr-${prInfo.number}`,
        platform: "vercel",
        status: "building",
        branch: prInfo.branch,
        commit: prInfo.commit,
        commitMessage: prInfo.title,
      },
    });

    return {
      id: preview.id,
      platform: "vercel",
      projectId: config.projectId,
      prNumber: prInfo.number,
      url: "", // Will be filled when ready
      status: "building",
      branch: prInfo.branch,
      commit: prInfo.commit,
      createdAt: preview.createdAt.toISOString(),
      updatedAt: preview.updatedAt.toISOString(),
      expiresAt: config.autoDelete
        ? new Date(Date.now() + config.deleteAfterHours * 3600000).toISOString()
        : undefined,
    };
  }

  return null;
}

// Check preview environment status
export async function checkPreviewStatus(
  platform: string,
  deploymentId: string,
  token: string
): Promise<{ status: string; url?: string; error?: string }> {
  if (platform === "vercel") {
    const client = createVercelClient(token);
    try {
      const deployment = await client.getDeployment(deploymentId);
      return {
        status: deployment.state,
        url: deployment.url ? `https://${deployment.url}` : undefined,
        error: deployment.errorMessage,
      };
    } catch (error) {
      return {
        status: "error",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  return { status: "unknown" };
}

// Clean up stale preview environments
export async function cleanupStalePreviewEnvironments(): Promise<number> {
  const now = new Date();
  
  // Find deployments that have exceeded their expiry
  const staleDeployments = await prisma.deployment.findMany({
    where: {
      status: "ready",
      createdAt: {
        lt: new Date(now.getTime() - 7 * 24 * 3600000), // 7 days old
      },
    },
  });

  // Mark as deleted (actual cleanup would depend on the platform API)
  const deleted = await prisma.deployment.updateMany({
    where: {
      id: { in: staleDeployments.map((d) => d.id) },
    },
    data: {
      status: "deleted",
      updatedAt: now,
    },
  });

  return deleted.count;
}

// Run E2E tests against preview environment
export async function runPreviewTests(
  previewUrl: string,
  testCommand?: string
): Promise<{
  success: boolean;
  results?: {
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
  };
  error?: string;
}> {
  // This would integrate with Playwright, Cypress, etc.
  // For now, return a placeholder
  return {
    success: true,
    results: {
      passed: 0,
      failed: 0,
      skipped: 0,
      duration: 0,
    },
  };
}

// API for managing preview environments
export const previewEnvironmentService = {
  create: createPreviewEnvironment,
  checkStatus: checkPreviewStatus,
  cleanup: cleanupStalePreviewEnvironments,
  runTests: runPreviewTests,
};
