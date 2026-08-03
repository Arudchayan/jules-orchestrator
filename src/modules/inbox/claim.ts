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
