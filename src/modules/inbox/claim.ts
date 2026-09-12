type ClaimUser = {
  id: string
  email: string
}

type OperatorEventRow = {
  id: string
  type: string
  sessionId: string | null
  userId: string | null
  createdAt: Date
}

type ClaimPrisma = {
  operatorEvent: {
    create(args: {
      data: {
        type: "claim"
        sessionId: string
        userId: string
        payload: string
      }
    }): Promise<OperatorEventRow>
  }
}

export type ClaimInboxSessionParams = {
  prisma: ClaimPrisma
  sessionId: string
  user: ClaimUser
}

export type ClaimedInboxSession = {
  id: string
  type: string
  sessionId: string | null
  userId: string | null
  createdAt: string
}

export function parseClaimedBy(payload: string | null | undefined): string | null {
  if (!payload) return null
  try {
    const parsed = JSON.parse(payload) as { claimedBy?: unknown }
    return typeof parsed.claimedBy === "string" && parsed.claimedBy.trim()
      ? parsed.claimedBy
      : null
  } catch {
    return null
  }
}

export type ClaimLookupPrisma = {
  operatorEvent: {
    findMany(args: {
      where: { type: string; sessionId: { in: string[] } }
      orderBy: { createdAt: "desc" }
      take: number
      select: {
        sessionId: true
        payload: true
        userId: true
        createdAt: true
      }
    }): Promise<
      Array<{
        sessionId: string | null
        payload: string | null
        userId: string | null
        createdAt: Date
      }>
    >
  }
}

export type LatestClaim = {
  claimedBy: string
  claimedAt: string
  userId: string | null
}

export async function getLatestClaimsForSessions({
  prisma,
  sessionIds,
}: {
  prisma: ClaimLookupPrisma
  sessionIds: string[]
}): Promise<Map<string, LatestClaim>> {
  const claims = new Map<string, LatestClaim>()
  if (sessionIds.length === 0) return claims

  const events = await prisma.operatorEvent.findMany({
    where: { type: "claim", sessionId: { in: sessionIds } },
    orderBy: { createdAt: "desc" },
    take: Math.max(sessionIds.length * 2, 50),
    select: { sessionId: true, payload: true, userId: true, createdAt: true },
  })

  for (const event of events) {
    if (!event.sessionId || claims.has(event.sessionId)) continue
    const claimedBy = parseClaimedBy(event.payload)
    if (!claimedBy) continue
    claims.set(event.sessionId, {
      claimedBy,
      claimedAt: event.createdAt.toISOString(),
      userId: event.userId,
    })
  }

  return claims
}

export async function claimInboxSession({
  prisma,
  sessionId,
  user,
}: ClaimInboxSessionParams): Promise<ClaimedInboxSession> {
  const trimmedSessionId = sessionId.trim()
  if (!trimmedSessionId) {
    throw new Error("sessionId is required")
  }

  const event = await prisma.operatorEvent.create({
    data: {
      type: "claim",
      sessionId: trimmedSessionId,
      userId: user.id,
      payload: JSON.stringify({ claimedBy: user.email }),
    },
  })

  return {
    id: event.id,
    type: event.type,
    sessionId: event.sessionId,
    userId: event.userId,
    createdAt: event.createdAt.toISOString(),
  }
}
