import { NextRequest, NextResponse } from "next/server"

import { auth } from "@/auth"
import prisma from "@/lib/db"
import { withErrorHandler } from "@/lib/api-error-handler";


type SearchResult = {
  id: string
  type: "session" | "workflow" | "integration" | "template" | "runbook" | "skill" | "model" | "alertRule" | "scheduledJob" | "incident"
  title: string
  summary: string
  status: string
  updatedAt: string
  owner?: string
  tags?: string[]
}

const TYPE_MAP: Record<string, SearchResult["type"]> = {
  sessions: "session",
  session: "session",
  workflows: "workflow",
  workflow: "workflow",
  integrations: "integration",
  integration: "integration",
  templates: "template",
  template: "template",
  runbooks: "runbook",
  runbook: "runbook",
  skills: "skill",
  skill: "skill",
  models: "model",
  model: "model",
  alertrules: "alertRule",
  alertrule: "alertRule",
  alerts: "alertRule",
  alert: "alertRule",
  scheduledjobs: "scheduledJob",
  scheduledjob: "scheduledJob",
  jobs: "scheduledJob",
  job: "scheduledJob",
  incidents: "incident",
  incident: "incident",
}

const MAX_RESULTS_PER_TYPE = 20

async function GET_HANDLER(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true, name: true, email: true },
  })

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const searchParams = request.nextUrl.searchParams
  const query = (searchParams.get("q") || "").trim().toLowerCase()
  const typesParam = searchParams.get("types")

  const requestedTypes = typesParam
    ? typesParam
        .split(",")
        .map((type) => TYPE_MAP[type.trim().toLowerCase()])
        .filter(Boolean)
    : []

  const allowedTypes = requestedTypes.length
    ? new Set(requestedTypes)
    : new Set<SearchResult["type"]>(["session", "workflow", "integration", "incident"])

  const userWorkflows = await prisma.workflow.findMany({
    where: { userId: user.id },
    select: { id: true },
  })
  const workflowIds = userWorkflows.map((workflow) => workflow.id)

  const sessionResults = allowedTypes.has("session")
    ? await prisma.session.findMany({
        where: {
          workflowRun: {
            is: {
              workflow: {
                userId: user.id,
              },
            },
          },
          OR: query
            ? [
                { title: { contains: query } },
                { prompt: { contains: query } },
                { julesSessionId: { contains: query } },
              ]
            : undefined,
        },
        orderBy: { updatedAt: "desc" },
        take: MAX_RESULTS_PER_TYPE,
      })
    : []

  const workflowResults = allowedTypes.has("workflow")
    ? await prisma.workflow.findMany({
        where: {
          userId: user.id,
          OR: query
            ? [
                { name: { contains: query } },
                { description: { contains: query } },
              ]
            : undefined,
        },
        orderBy: { updatedAt: "desc" },
        take: MAX_RESULTS_PER_TYPE,
      })
    : []

  const integrationResults = allowedTypes.has("integration")
    ? await prisma.integration.findMany({
        where: {
          userId: user.id,
          OR: query
            ? [
                { name: { contains: query } },
                { type: { contains: query } },
              ]
            : undefined,
        },
        orderBy: { updatedAt: "desc" },
        take: MAX_RESULTS_PER_TYPE,
      })
    : []

  const incidentResults = allowedTypes.has("incident")
    ? await prisma.incident.findMany({
        where: {
          OR: query
            ? [
                { title: { contains: query } },
                { description: { contains: query } },
              ]
            : undefined,
        },
        orderBy: { updatedAt: "desc" },
        take: MAX_RESULTS_PER_TYPE,
      })
    : []

  const results: (SearchResult & { _updatedAtMs: number; _searchIndex: string })[] = [
    ...sessionResults.map((item) => ({
      id: item.id,
      type: "session" as const,
      title: item.title || item.julesSessionId,
      summary: item.prompt.slice(0, 180),
      status: item.state,
      updatedAt: item.updatedAt.toISOString(),
      owner: user.name || user.email,
      tags: [item.triggeredBy || "manual"],
      _updatedAtMs: item.updatedAt.getTime(),
      _searchIndex: (
        (item.title || item.julesSessionId) + " " + item.prompt.slice(0, 180) + " " + (user.name || user.email || "") + " " + (item.triggeredBy || "manual")
      ).toLowerCase()
    })),
    ...workflowResults.map((item) => ({
      id: item.id,
      type: "workflow" as const,
      title: item.name,
      summary: item.description || "No description provided",
      status: item.isActive ? "Active" : "Paused",
      updatedAt: item.updatedAt.toISOString(),
      owner: user.name || user.email,
      tags: ["workflow"],
      _updatedAtMs: item.updatedAt.getTime(),
      _searchIndex: (
        item.name + " " + (item.description || "No description provided") + " " + (user.name || user.email || "") + " workflow"
      ).toLowerCase()
    })),
    ...integrationResults.map((item) => ({
      id: item.id,
      type: "integration" as const,
      title: item.name,
      summary: `${item.type} integration`,
      status: item.isActive ? "Healthy" : "Disabled",
      updatedAt: item.updatedAt.toISOString(),
      owner: user.name || user.email,
      tags: [item.type],
      _updatedAtMs: item.updatedAt.getTime(),
      _searchIndex: (
        item.name + " " + `${item.type} integration` + " " + (user.name || user.email || "") + " " + item.type
      ).toLowerCase()
    })),
    ...incidentResults.map((item) => ({
      id: item.id,
      type: "incident" as const,
      title: item.title,
      summary: item.description || "No description provided",
      status: item.status,
      updatedAt: item.updatedAt.toISOString(),
      owner: undefined, // Incidents are global
      tags: [item.severity],
      _updatedAtMs: item.updatedAt.getTime(),
      _searchIndex: (
        item.title + " " + (item.description || "No description provided") + " " + item.status + " " + item.severity
      ).toLowerCase()
    })),
  ]

  const mappedResults = results;

  const filteredResults = query
    ? mappedResults.filter((result) => result._searchIndex.includes(query))
    : mappedResults

  const counts = filteredResults.reduce<Record<string, number>>((accumulator, result) => {
    accumulator[result.type] = (accumulator[result.type] ?? 0) + 1
    return accumulator
  }, {})

  const maxTotal = MAX_RESULTS_PER_TYPE * 3
  const finalResults = filteredResults
    .sort((a, b) => b._updatedAtMs - a._updatedAtMs)
    .slice(0, maxTotal)
    .map((result) => {
      const { _searchIndex, _updatedAtMs, ...rest } = result;
      return rest;
    })

  return NextResponse.json({
    results: finalResults,
    meta: {
      query,
      types: Array.from(allowedTypes),
      total: finalResults.length,
      counts,
      workflowScope: workflowIds.length,
    },
  })
}

export const GET = withErrorHandler(GET_HANDLER);
