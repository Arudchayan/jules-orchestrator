export type StaleBannerInput = {
  lastSuccessAt: Date | string | null
  now?: Date
  maxLagMs: number
}

export type StaleBanner = {
  stale: true
  lagMs: number | null
  message: string
}

function timestamp(value: Date | string | null): number | null {
  if (value instanceof Date) {
    const time = value.getTime()
    return Number.isFinite(time) ? time : null
  }

  if (typeof value === "string" && value.trim()) {
    const time = Date.parse(value)
    return Number.isFinite(time) ? time : null
  }

  return null
}

export function buildStaleBanner({
  lastSuccessAt,
  now = new Date(),
  maxLagMs,
}: StaleBannerInput): StaleBanner | null {
  const lastSuccessMs = timestamp(lastSuccessAt)
  if (lastSuccessMs === null) {
    return {
      stale: true,
      lagMs: null,
      message: "Jules data is stale; no successful sync has been recorded.",
    }
  }

  const lagMs = Math.max(0, now.getTime() - lastSuccessMs)
  if (lagMs <= maxLagMs) return null

  const lagMinutes = Math.round(lagMs / 60_000)
  return {
    stale: true,
    lagMs,
    message: `Jules data is stale; last successful sync was ${lagMinutes} minutes ago.`,
  }
}
