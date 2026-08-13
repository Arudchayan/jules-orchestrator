import type { DrillResult } from "./drills";

const STORAGE_KEY = "jules-threat-drill-progress:v1";

export type DrillProgress = Record<string, DrillResult>;

export type CommanderRank = {
  label: string;
  level: number;
};

export function loadDrillProgress(storage: Pick<Storage, "getItem"> = window.localStorage): DrillProgress {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as DrillProgress;
  } catch {
    return {};
  }
}

export function saveDrillProgress(
  progress: DrillProgress,
  storage: Pick<Storage, "setItem"> = window.localStorage,
): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage can be unavailable in private/embedded contexts; progress is optional.
  }
}

export function mergeDrillResult(progress: DrillProgress, result: DrillResult): DrillProgress {
  const previous = progress[result.drillId];
  if (!previous) return { ...progress, [result.drillId]: result };
  const previousScore = previous.percentage * 100 + previous.earned;
  const nextScore = result.percentage * 100 + result.earned;
  return {
    ...progress,
    [result.drillId]: nextScore >= previousScore ? result : previous,
  };
}

export function computeCommanderRank(progress: DrillProgress): CommanderRank {
  const results = Object.values(progress);
  if (results.length === 0) return { label: "Recruit", level: 0 };
  const totalPercentage =
    results.reduce((sum, result) => sum + result.percentage, 0) / results.length;

  if (totalPercentage >= 90) return { label: "Warden", level: 4 };
  if (totalPercentage >= 75) return { label: "Sentinel", level: 3 };
  if (totalPercentage >= 60) return { label: "Operator", level: 2 };
  if (totalPercentage >= 40) return { label: "Cadet", level: 1 };
  return { label: "Recruit", level: 0 };
}

export function summarizeDrillProgress(progress: DrillProgress): {
  completed: number;
  totalEarned: number;
  totalMax: number;
  totalPercentage: number;
} {
  const results = Object.values(progress);
  const totalEarned = results.reduce((sum, result) => sum + result.earned, 0);
  const totalMax = results.reduce((sum, result) => sum + result.maxScore, 0);
  return {
    completed: results.length,
    totalEarned,
    totalMax,
    totalPercentage: totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0,
  };
}
