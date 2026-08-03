export type OperatorEventCounts = {
  claims: number
  skips: number
  openInJules: number
}

export type RankingV2Weights = {
  needsYou: number
  stale: number
  hasPr: number
  failed: number
  skipPenalty: number
}

export const DEFAULT_RANKING_V2_WEIGHTS: RankingV2Weights = {
  needsYou: 90,
  stale: 20,
  hasPr: 8,
  failed: 85,
  skipPenalty: 10,
}

function safeCount(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0
}

function roundWeight(value: number): number {
  return Math.round(value * 100) / 100
}

function clampWeight(value: number): number {
  return roundWeight(Math.max(0, Math.min(120, value)))
}

export function adjustRankingWeights(
  counts: OperatorEventCounts,
  base: RankingV2Weights = DEFAULT_RANKING_V2_WEIGHTS,
): RankingV2Weights {
  const claims = safeCount(counts.claims)
  const skips = safeCount(counts.skips)
  const openInJules = safeCount(counts.openInJules)
  const total = claims + skips + openInJules

  if (total === 0) return { ...base }

  const claimRate = claims / total
  const skipRate = skips / total
  const openRate = openInJules / total

  return {
    needsYou: clampWeight(base.needsYou * (1 + claimRate * 0.25 - skipRate * 0.2)),
    stale: clampWeight(base.stale * (1 + openRate * 0.3)),
    hasPr: clampWeight(base.hasPr * (1 + claimRate * 0.1)),
    failed: clampWeight(base.failed * (1 + openRate * 0.1 - skipRate * 0.05)),
    skipPenalty: clampWeight(base.skipPenalty * (1 + skipRate * 0.5 - claimRate * 0.2)),
  }
}
