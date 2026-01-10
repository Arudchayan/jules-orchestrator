// Test Coverage Enforcement
// Monitors test coverage and triggers auto-fix sessions when coverage drops

import prisma from "@/lib/db";
import type { AutoFixRequest } from "../types";

export interface CoverageReport {
  // Overall coverage
  lines: { total: number; covered: number; percentage: number };
  functions: { total: number; covered: number; percentage: number };
  branches: { total: number; covered: number; percentage: number };
  statements: { total: number; covered: number; percentage: number };

  // File-level coverage
  files: Array<{
    path: string;
    lines: number;
    coveredLines: number;
    percentage: number;
    uncoveredLines: number[];
  }>;

  // Timestamp
  timestamp: string;
  commit: string;
  branch: string;
}

export interface CoverageThreshold {
  lines: number;
  functions: number;
  branches: number;
  statements: number;
}

const DEFAULT_THRESHOLDS: CoverageThreshold = {
  lines: 70,
  functions: 70,
  branches: 60,
  statements: 70,
};

// Check if coverage meets thresholds
export function checkCoverageThresholds(
  report: CoverageReport,
  thresholds: CoverageThreshold = DEFAULT_THRESHOLDS
): {
  passed: boolean;
  failures: Array<{
    metric: string;
    actual: number;
    required: number;
  }>;
} {
  const failures: Array<{ metric: string; actual: number; required: number }> = [];

  if (report.lines.percentage < thresholds.lines) {
    failures.push({
      metric: "lines",
      actual: report.lines.percentage,
      required: thresholds.lines,
    });
  }

  if (report.functions.percentage < thresholds.functions) {
    failures.push({
      metric: "functions",
      actual: report.functions.percentage,
      required: thresholds.functions,
    });
  }

  if (report.branches.percentage < thresholds.branches) {
    failures.push({
      metric: "branches",
      actual: report.branches.percentage,
      required: thresholds.branches,
    });
  }

  if (report.statements.percentage < thresholds.statements) {
    failures.push({
      metric: "statements",
      actual: report.statements.percentage,
      required: thresholds.statements,
    });
  }

  return {
    passed: failures.length === 0,
    failures,
  };
}

// Find files with lowest coverage
export function findLowestCoverageFiles(
  report: CoverageReport,
  limit: number = 10
): Array<{
  path: string;
  percentage: number;
  uncoveredLines: number[];
}> {
  return report.files
    .filter((f) => f.lines > 0) // Exclude empty files
    .sort((a, b) => a.percentage - b.percentage)
    .slice(0, limit)
    .map((f) => ({
      path: f.path,
      percentage: f.percentage,
      uncoveredLines: f.uncoveredLines,
    }));
}

// Compare coverage between commits
export function compareCoverage(
  current: CoverageReport,
  previous: CoverageReport
): {
  linesDiff: number;
  functionsDiff: number;
  branchesDiff: number;
  statementsDiff: number;
  improved: boolean;
  newUncoveredFiles: string[];
} {
  const previousFilesSet = new Set(previous.files.map((f) => f.path));
  const newUncoveredFiles = current.files
    .filter((f) => f.percentage < 50 && !previousFilesSet.has(f.path))
    .map((f) => f.path);

  const linesDiff = current.lines.percentage - previous.lines.percentage;
  const functionsDiff = current.functions.percentage - previous.functions.percentage;
  const branchesDiff = current.branches.percentage - previous.branches.percentage;
  const statementsDiff = current.statements.percentage - previous.statements.percentage;

  return {
    linesDiff,
    functionsDiff,
    branchesDiff,
    statementsDiff,
    improved: linesDiff >= 0 && functionsDiff >= 0,
    newUncoveredFiles,
  };
}

// Create auto-fix request for coverage improvement
export function createCoverageFixRequest(
  report: CoverageReport,
  thresholdResult: ReturnType<typeof checkCoverageThresholds>,
  sourceId: string
): AutoFixRequest {
  const lowestFiles = findLowestCoverageFiles(report, 5);

  const prompt = `Improve test coverage for the codebase. Current coverage is below the required thresholds:

${thresholdResult.failures
  .map((f) => `- ${f.metric}: ${f.actual.toFixed(1)}% (required: ${f.required}%)`)
  .join("\n")}

Files with lowest coverage that need tests:
${lowestFiles
  .map((f) => `- ${f.path}: ${f.percentage.toFixed(1)}% (uncovered lines: ${f.uncoveredLines.slice(0, 10).join(", ")}${f.uncoveredLines.length > 10 ? "..." : ""})`)
  .join("\n")}

Please:
1. Analyze the uncovered code paths
2. Write comprehensive unit tests
3. Focus on edge cases and error handling
4. Ensure tests are maintainable and well-documented
5. Aim to increase overall coverage above ${DEFAULT_THRESHOLDS.lines}%`;

  return {
    title: "Improve Test Coverage",
    prompt,
    sourceId,
    branch: report.branch,
    context: {
      relatedFiles: lowestFiles.map((f) => f.path),
    },
    priority: thresholdResult.failures.some((f) => f.actual < 30) ? "high" : "medium",
    triggeredBy: {
      source: "coverage_check",
      event: {
        id: `coverage-${report.commit}`,
        type: "ci.completed",
        source: "coverage",
        timestamp: report.timestamp,
        payload: { report } as unknown as Record<string, unknown>,
      },
      variables: {
        commit: report.commit,
        branch: report.branch,
        coverage: report.lines.percentage,
      },
    },
  };
}

// Parse coverage from common formats
export function parseCoverageFromLcov(lcovContent: string): Partial<CoverageReport> {
  const files: CoverageReport["files"] = [];
  let currentFile: string | null = null;
  let lines = 0;
  let coveredLines = 0;
  const uncoveredLines: number[] = [];

  for (const line of lcovContent.split("\n")) {
    if (line.startsWith("SF:")) {
      currentFile = line.slice(3);
      lines = 0;
      coveredLines = 0;
      uncoveredLines.length = 0;
    } else if (line.startsWith("LF:")) {
      lines = parseInt(line.slice(3), 10);
    } else if (line.startsWith("LH:")) {
      coveredLines = parseInt(line.slice(3), 10);
    } else if (line.startsWith("DA:")) {
      const [lineNum, hits] = line.slice(3).split(",").map(Number);
      if (hits === 0) {
        uncoveredLines.push(lineNum);
      }
    } else if (line === "end_of_record" && currentFile) {
      files.push({
        path: currentFile,
        lines,
        coveredLines,
        percentage: lines > 0 ? (coveredLines / lines) * 100 : 100,
        uncoveredLines: [...uncoveredLines],
      });
      currentFile = null;
    }
  }

  const totalLines = files.reduce((sum, f) => sum + f.lines, 0);
  const totalCovered = files.reduce((sum, f) => sum + f.coveredLines, 0);

  return {
    lines: {
      total: totalLines,
      covered: totalCovered,
      percentage: totalLines > 0 ? (totalCovered / totalLines) * 100 : 0,
    },
    files,
  };
}

export const coverageService = {
  checkThresholds: checkCoverageThresholds,
  findLowestFiles: findLowestCoverageFiles,
  compare: compareCoverage,
  createFixRequest: createCoverageFixRequest,
  parseLcov: parseCoverageFromLcov,
};
