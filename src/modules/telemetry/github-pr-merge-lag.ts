export type PrMergeLagInput = {
  createdAt: Date | string | null
  mergedAt: Date | string | null
}

export type PrMergeLag = {
  count: number
  averageHours: number
}

type GitHubPullRequestResponse = {
  created_at?: string | null
  merged_at?: string | null
}

function toTime(value: Date | string | null): number | null {
  if (value instanceof Date) return value.getTime()
  if (typeof value === "string" && value.trim()) {
    const time = Date.parse(value)
    return Number.isFinite(time) ? time : null
  }
  return null
}

export function computePrMergeLag(inputs: readonly PrMergeLagInput[]): PrMergeLag {
  const hours: number[] = []

  for (const input of inputs) {
    const createdAt = toTime(input.createdAt)
    const mergedAt = toTime(input.mergedAt)
    if (createdAt === null || mergedAt === null || mergedAt < createdAt) continue
    hours.push((mergedAt - createdAt) / 3_600_000)
  }

  if (hours.length === 0) return { count: 0, averageHours: 0 }

  const averageHours = hours.reduce((sum, value) => sum + value, 0) / hours.length
  return { count: hours.length, averageHours: Math.round(averageHours * 10) / 10 }
}

export function githubPullRequestApiUrl(url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }

  if (parsed.hostname !== "github.com") return null
  const parts = parsed.pathname.split("/").filter(Boolean)
  if (parts.length < 4 || parts[2] !== "pull") return null

  return `https://api.github.com/repos/${parts[0]}/${parts[1]}/pulls/${parts[3]}`
}

export async function fetchPrMergeLagFromGitHub(
  prUrls: readonly string[],
  token: string | undefined = process.env.GITHUB_TOKEN,
): Promise<PrMergeLag> {
  if (!token) return { count: 0, averageHours: 0 }

  const inputs: PrMergeLagInput[] = []
  for (const prUrl of prUrls) {
    const apiUrl = githubPullRequestApiUrl(prUrl)
    if (!apiUrl) continue

    const response = await fetch(apiUrl, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "jules-orchestrator-analytics",
      },
    })
    if (!response.ok) continue

    const body = (await response.json()) as GitHubPullRequestResponse
    inputs.push({ createdAt: body.created_at ?? null, mergedAt: body.merged_at ?? null })
  }

  return computePrMergeLag(inputs)
}
