// Codebase Health Score Tracking
// Analyzes repository metrics and tracks health over time

import prisma from "@/lib/db";

type CodebaseHealthRecord = Awaited<ReturnType<typeof prisma.codebaseHealth.findMany>>[number];

export interface HealthMetrics {
  // Code quality
  lintErrors: number;
  typeErrors: number;
  todoCount: number;
  complexityScore: number;

  // Test coverage
  testCoverage: number;
  testCount: number;
  testsPassing: number;
  testsFailing: number;

  // Dependencies
  outdatedDeps: number;
  vulnerableDeps: number;

  // Documentation
  documentedFunctions: number;
  totalFunctions: number;

  // Size
  totalFiles: number;
  totalLines: number;
}

export interface HealthScore {
  overall: number; // 0-100
  breakdown: {
    codeQuality: number;
    testCoverage: number;
    dependencies: number;
    documentation: number;
  };
  trend: "improving" | "stable" | "declining";
  issues: Array<{
    severity: "critical" | "warning" | "info";
    category: string;
    message: string;
    suggestion?: string;
  }>;
}

// Calculate health score from metrics
export function calculateHealthScore(metrics: HealthMetrics): HealthScore {
  const issues: HealthScore["issues"] = [];

  // Code Quality Score (0-100)
  let codeQualityScore = 100;
  if (metrics.lintErrors > 0) {
    codeQualityScore -= Math.min(30, metrics.lintErrors * 2);
    issues.push({
      severity: metrics.lintErrors > 10 ? "warning" : "info",
      category: "code-quality",
      message: `${metrics.lintErrors} linting errors found`,
      suggestion: "Run linter with --fix flag to auto-fix issues",
    });
  }
  if (metrics.typeErrors > 0) {
    codeQualityScore -= Math.min(40, metrics.typeErrors * 5);
    issues.push({
      severity: "critical",
      category: "code-quality",
      message: `${metrics.typeErrors} TypeScript errors found`,
      suggestion: "Fix type errors to ensure type safety",
    });
  }
  if (metrics.todoCount > 20) {
    codeQualityScore -= 10;
    issues.push({
      severity: "info",
      category: "code-quality",
      message: `${metrics.todoCount} TODO comments found`,
      suggestion: "Consider creating issues for TODO items",
    });
  }
  if (metrics.complexityScore > 15) {
    codeQualityScore -= Math.min(20, (metrics.complexityScore - 15) * 2);
    issues.push({
      severity: "warning",
      category: "code-quality",
      message: `High code complexity detected (${metrics.complexityScore})`,
      suggestion: "Refactor complex functions into smaller units",
    });
  }
  codeQualityScore = Math.max(0, codeQualityScore);

  // Test Coverage Score (0-100)
  let testCoverageScore = metrics.testCoverage;
  if (metrics.testCoverage < 50) {
    issues.push({
      severity: "warning",
      category: "testing",
      message: `Test coverage is low (${metrics.testCoverage}%)`,
      suggestion: "Add more unit tests to improve coverage",
    });
  }
  if (metrics.testsFailing > 0) {
    testCoverageScore -= metrics.testsFailing * 10;
    issues.push({
      severity: "critical",
      category: "testing",
      message: `${metrics.testsFailing} tests are failing`,
      suggestion: "Fix failing tests before deploying",
    });
  }
  testCoverageScore = Math.max(0, Math.min(100, testCoverageScore));

  // Dependencies Score (0-100)
  let dependenciesScore = 100;
  if (metrics.vulnerableDeps > 0) {
    dependenciesScore -= metrics.vulnerableDeps * 15;
    issues.push({
      severity: "critical",
      category: "security",
      message: `${metrics.vulnerableDeps} vulnerable dependencies found`,
      suggestion: "Run npm audit fix or update vulnerable packages",
    });
  }
  if (metrics.outdatedDeps > 10) {
    dependenciesScore -= Math.min(30, (metrics.outdatedDeps - 10) * 2);
    issues.push({
      severity: "info",
      category: "dependencies",
      message: `${metrics.outdatedDeps} outdated dependencies`,
      suggestion: "Consider updating dependencies regularly",
    });
  }
  dependenciesScore = Math.max(0, dependenciesScore);

  // Documentation Score (0-100)
  let documentationScore = 100;
  if (metrics.totalFunctions > 0) {
    const docPercentage = (metrics.documentedFunctions / metrics.totalFunctions) * 100;
    documentationScore = docPercentage;
    if (docPercentage < 30) {
      issues.push({
        severity: "info",
        category: "documentation",
        message: `Only ${Math.round(docPercentage)}% of functions are documented`,
        suggestion: "Add JSDoc comments to public functions",
      });
    }
  }

  // Overall score (weighted average)
  const overall = Math.round(
    codeQualityScore * 0.35 +
    testCoverageScore * 0.30 +
    dependenciesScore * 0.25 +
    documentationScore * 0.10
  );

  return {
    overall,
    breakdown: {
      codeQuality: Math.round(codeQualityScore),
      testCoverage: Math.round(testCoverageScore),
      dependencies: Math.round(dependenciesScore),
      documentation: Math.round(documentationScore),
    },
    trend: "stable", // Would be calculated from historical data
    issues: issues.sort((a, b) => {
      const severityOrder = { critical: 0, warning: 1, info: 2 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    }),
  };
}

// Store health measurement
export async function recordHealthMeasurement(
  repoOwner: string,
  repoName: string,
  branch: string,
  metrics: HealthMetrics
): Promise<HealthScore> {
  const score = calculateHealthScore(metrics);

  // Get previous measurement for trend
  const previous = await prisma.codebaseHealth.findFirst({
    where: {
      repoOwner,
      repoName,
      branch,
    },
    orderBy: {
      measuredAt: "desc",
    },
  });

  // Determine trend
  let trend: "improving" | "stable" | "declining" = "stable";
  if (previous) {
    const scoreDiff = score.overall - (previous.healthScore || 0);
    if (scoreDiff > 5) trend = "improving";
    else if (scoreDiff < -5) trend = "declining";
  }

  // Store new measurement
  await prisma.codebaseHealth.create({
    data: {
      repoOwner,
      repoName,
      branch,
      healthScore: score.overall,
      techDebtScore: 100 - score.breakdown.codeQuality,
      testCoverage: metrics.testCoverage,
      lintErrors: metrics.lintErrors,
      typeErrors: metrics.typeErrors,
      todoCount: metrics.todoCount,
      complexityScore: metrics.complexityScore,
      previousScore: previous?.healthScore,
      scoreTrend: trend,
    },
  });

  return { ...score, trend };
}

// Get health history
export async function getHealthHistory(
  repoOwner: string,
  repoName: string,
  branch: string,
  days: number = 30
): Promise<Array<{
  date: string;
  score: number;
  breakdown: {
    codeQuality: number;
    testCoverage: number;
  };
}>> {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const measurements = (await prisma.codebaseHealth.findMany({
    where: {
      repoOwner,
      repoName,
      branch,
      measuredAt: {
        gte: startDate,
      },
    },
    orderBy: {
      measuredAt: "asc",
    },
  })) as CodebaseHealthRecord[];

  return measurements.map((m) => ({
    date: m.measuredAt.toISOString().split("T")[0],
    score: m.healthScore || 0,
    breakdown: {
      codeQuality: 100 - (m.techDebtScore || 0),
      testCoverage: m.testCoverage || 0,
    },
  }));
}

// Check if health has degraded and should trigger auto-fix
export async function checkHealthDegradation(
  repoOwner: string,
  repoName: string,
  branch: string,
  threshold: number = 10
): Promise<{
  degraded: boolean;
  scoreDrop: number;
  issues: HealthScore["issues"];
} | null> {
  const measurements = (await prisma.codebaseHealth.findMany({
    where: {
      repoOwner,
      repoName,
      branch,
    },
    orderBy: {
      measuredAt: "desc",
    },
    take: 2,
  })) as CodebaseHealthRecord[];

  if (measurements.length < 2) {
    return null;
  }

  const [current, previous] = measurements;
  const scoreDrop = (previous.healthScore || 0) - (current.healthScore || 0);

  if (scoreDrop >= threshold) {
    // Analyze what caused the drop
    const issues: HealthScore["issues"] = [];

    if ((current.lintErrors || 0) > (previous.lintErrors || 0)) {
      issues.push({
        severity: "warning",
        category: "code-quality",
        message: `Lint errors increased from ${previous.lintErrors} to ${current.lintErrors}`,
        suggestion: "Run linter to fix new issues",
      });
    }

    if ((current.typeErrors || 0) > (previous.typeErrors || 0)) {
      issues.push({
        severity: "critical",
        category: "code-quality",
        message: `Type errors increased from ${previous.typeErrors} to ${current.typeErrors}`,
        suggestion: "Fix TypeScript errors",
      });
    }

    if ((current.testCoverage || 0) < (previous.testCoverage || 0)) {
      issues.push({
        severity: "warning",
        category: "testing",
        message: `Test coverage dropped from ${previous.testCoverage}% to ${current.testCoverage}%`,
        suggestion: "Add tests for new code",
      });
    }

    return {
      degraded: true,
      scoreDrop,
      issues,
    };
  }

  return {
    degraded: false,
    scoreDrop,
    issues: [],
  };
}

export const codebaseHealthService = {
  calculateScore: calculateHealthScore,
  record: recordHealthMeasurement,
  getHistory: getHealthHistory,
  checkDegradation: checkHealthDegradation,
};
