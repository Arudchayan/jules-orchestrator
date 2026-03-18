// Codebase Health API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { codebaseHealthService, type HealthMetrics } from "@/lib/codebase-health";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";


// GET /api/health - Get health overview for all repos
async function GET_HANDLER(request: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const searchParams = request.nextUrl.searchParams;
    const repoOwner = searchParams.get("owner");
    const repoName = searchParams.get("repo");
    const branch = searchParams.get("branch") || "main";
    const days = parseInt(searchParams.get("days") || "30", 10);

    if (repoOwner && repoName) {
      // Get specific repo health
      const history = await codebaseHealthService.getHistory(
        repoOwner,
        repoName,
        branch,
        days
      );

      const latest = await prisma.codebaseHealth.findFirst({
        where: { repoOwner, repoName, branch },
        orderBy: { measuredAt: "desc" },
      });

      const degradation = await codebaseHealthService.checkDegradation(
        repoOwner,
        repoName,
        branch
      );

      return NextResponse.json({
        repo: `${repoOwner}/${repoName}`,
        branch,
        latest: latest
          ? {
              score: latest.healthScore,
              testCoverage: latest.testCoverage,
              lintErrors: latest.lintErrors,
              typeErrors: latest.typeErrors,
              trend: latest.scoreTrend,
              measuredAt: latest.measuredAt,
            }
          : null,
        history,
        degradation,
      });
    }

    // Get all repo health summaries
    const repos = await prisma.codebaseHealth.findMany({
      select: {
        repoOwner: true,
        repoName: true,
        healthScore: true,
        measuredAt: true,
      },
      orderBy: {
        measuredAt: "desc",
      },
    });

    const latestByRepo = new Map<string, (typeof repos)[number]>();
    for (const repo of repos) {
      const key = `${repo.repoOwner}/${repo.repoName}`;
      if (!latestByRepo.has(key)) {
        latestByRepo.set(key, repo);
      }
    }

    return NextResponse.json({
      repos: Array.from(latestByRepo.values()).map((repo) => ({
        owner: repo.repoOwner,
        name: repo.repoName,
        latestScore: repo.healthScore,
        lastMeasured: repo.measuredAt,
      })),
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch health data:");
    return NextResponse.json(
      { error: "Failed to fetch health data" },
      { status: 500 }
    );
  }
}

// POST /api/health - Record new health measurement
async function POST_HANDLER(request: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { repoOwner, repoName, branch, metrics } = body as {
      repoOwner: string;
      repoName: string;
      branch: string;
      metrics: HealthMetrics;
    };

    if (!repoOwner || !repoName || !metrics) {
      return NextResponse.json(
        { error: "repoOwner, repoName, and metrics are required" },
        { status: 400 }
      );
    }

    const score = await codebaseHealthService.record(
      repoOwner,
      repoName,
      branch || "main",
      metrics
    );

    return NextResponse.json({
      success: true,
      score,
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to record health measurement:");
    return NextResponse.json(
      { error: "Failed to record health measurement" },
      { status: 500 }
    );
  }
}

export const GET = withErrorHandler(GET_HANDLER);

export const POST = withErrorHandler(POST_HANDLER);
