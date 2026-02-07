import { NextRequest, NextResponse } from "next/server"

type SearchResult = {
  id: string
  type: "session" | "workflow" | "integration"
  title: string
  summary: string
  status: string
  updatedAt: string
  owner?: string
  tags?: string[]
}

const MOCK_RESULTS: SearchResult[] = [
  {
    id: "sess-1021",
    type: "session",
    title: "Resolve auth callback loop",
    summary: "Investigate NextAuth redirect behavior and add guardrails.",
    status: "In progress",
    updatedAt: "2024-03-12T14:12:00Z",
    owner: "Ava Johnson",
    tags: ["auth", "nextjs"],
  },
  {
    id: "sess-1054",
    type: "session",
    title: "Stabilize scheduler retries",
    summary: "Adjust backoff policy to reduce duplicate execution.",
    status: "Queued",
    updatedAt: "2024-03-10T09:45:00Z",
    owner: "Luis Chen",
    tags: ["scheduler", "reliability"],
  },
  {
    id: "sess-1098",
    type: "session",
    title: "Clean up workflow telemetry",
    summary: "Align tracking events with the new analytics schema.",
    status: "Completed",
    updatedAt: "2024-03-06T18:22:00Z",
    owner: "Maya Patel",
    tags: ["analytics"],
  },
  {
    id: "wf-230",
    type: "workflow",
    title: "Post-deploy smoke check",
    summary: "Runs critical path tests after every production deploy.",
    status: "Active",
    updatedAt: "2024-03-11T16:30:00Z",
    owner: "SRE Team",
    tags: ["deploy", "tests"],
  },
  {
    id: "wf-245",
    type: "workflow",
    title: "Daily incident digest",
    summary: "Summarizes on-call incidents and pushes a recap to email.",
    status: "Paused",
    updatedAt: "2024-03-07T12:05:00Z",
    owner: "Ops",
    tags: ["on-call", "summary"],
  },
  {
    id: "wf-271",
    type: "workflow",
    title: "Workflow quality scan",
    summary: "Checks workflow templates for missing owners and alerts.",
    status: "Active",
    updatedAt: "2024-03-09T08:15:00Z",
    owner: "Automation",
    tags: ["governance"],
  },
  {
    id: "int-88",
    type: "integration",
    title: "Slack workspace",
    summary: "Sends alerts to #jules-alerts and #jules-sessions.",
    status: "Healthy",
    updatedAt: "2024-03-12T10:40:00Z",
    owner: "Comms",
    tags: ["notifications"],
  },
  {
    id: "int-93",
    type: "integration",
    title: "GitHub Actions",
    summary: "Monitors 12 repositories for failed CI workflows.",
    status: "Attention needed",
    updatedAt: "2024-03-05T22:50:00Z",
    owner: "DevOps",
    tags: ["ci", "monitoring"],
  },
  {
    id: "int-104",
    type: "integration",
    title: "Linear workspace",
    summary: "Creates sessions from high-priority incidents.",
    status: "Healthy",
    updatedAt: "2024-03-08T15:00:00Z",
    owner: "Product Ops",
    tags: ["ticketing"],
  },
]

const TYPE_MAP: Record<string, SearchResult["type"]> = {
  sessions: "session",
  session: "session",
  workflows: "workflow",
  workflow: "workflow",
  integrations: "integration",
  integration: "integration",
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const query = (searchParams.get("q") || "").toLowerCase()
  const typesParam = searchParams.get("types")

  const requestedTypes = typesParam
    ? typesParam
        .split(",")
        .map((type) => TYPE_MAP[type.trim().toLowerCase()])
        .filter(Boolean)
    : []

  const allowedTypes = requestedTypes.length
    ? new Set(requestedTypes)
    : new Set<SearchResult["type"]>(["session", "workflow", "integration"])

  const results = MOCK_RESULTS.filter((result) => {
    const matchesType = allowedTypes.has(result.type)
    const matchesQuery =
      !query ||
      result.title.toLowerCase().includes(query) ||
      result.summary.toLowerCase().includes(query) ||
      (result.owner ? result.owner.toLowerCase().includes(query) : false) ||
      (result.tags ?? []).some((tag) => tag.toLowerCase().includes(query))

    return matchesType && matchesQuery
  })

  const counts = results.reduce<Record<string, number>>((accumulator, result) => {
    accumulator[result.type] = (accumulator[result.type] ?? 0) + 1
    return accumulator
  }, {})

  return NextResponse.json({
    results,
    meta: {
      query,
      types: Array.from(allowedTypes),
      total: results.length,
      counts,
    },
  })
}
