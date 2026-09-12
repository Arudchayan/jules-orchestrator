import type { JulesClient } from "@/lib/jules-api";

export const BULK_MESSAGE_MAX_CARDS = 50;
export const BULK_MESSAGE_MAX_LENGTH = 5000;

export type BulkMessageJulesClient = Pick<JulesClient, "sendMessage">;

type TeamMembershipRow = { teamId: string };

type SnapshotOwnershipRow = {
  julesSessionId: string;
  userId: string | null;
};

type SessionOwnershipRow = {
  julesSessionId: string;
  workflowRun: {
    workflow: { userId: string | null; teamId: string | null } | null;
  } | null;
};

export type BulkMessageOwnershipPrisma = {
  julesSessionSnapshot: {
    findMany(args: {
      where: { julesSessionId: { in: string[] } };
      select: { julesSessionId: true; userId: true };
    }): Promise<SnapshotOwnershipRow[]>;
  };
  session: {
    findMany(args: {
      where: { julesSessionId: { in: string[] } };
      select: {
        julesSessionId: true;
        workflowRun: {
          select: { workflow: { select: { userId: true; teamId: true } } };
        };
      };
    }): Promise<SessionOwnershipRow[]>;
  };
  teamMember: {
    findMany(args: {
      where: { userId: string };
      select: { teamId: true };
    }): Promise<TeamMembershipRow[]>;
  };
};

export type BulkMessageCardResult = {
  cardId: string;
  ok: boolean;
  error?: string;
};

export type BulkMessageSummary = {
  results: BulkMessageCardResult[];
  successCount: number;
  failureCount: number;
};

function messageForSendError(error: unknown): string {
  return error instanceof Error ? error.message : "Failed to send message";
}

/**
 * Ownership/team authorization for bulk replies.
 *
 * A card is sendable when every ownership record attached to it allows the
 * operator: snapshot rows owned by someone else require a shared team,
 * workflow-linked sessions reuse the workflow read rule (owner, team member,
 * or public), and ids with no ownership record (live Jules sessions that have
 * never synced) are treated as shared.
 */
export async function authorizeBulkCards(input: {
  prisma: BulkMessageOwnershipPrisma;
  userId: string;
  cardIds: string[];
}): Promise<{ allowedIds: string[]; deniedIds: string[] }> {
  const { prisma, userId, cardIds } = input;
  const uniqueIds = [...new Set(cardIds.map((id) => id.trim()).filter(Boolean))];

  const [snapshots, sessions, memberships] = await Promise.all([
    prisma.julesSessionSnapshot.findMany({
      where: { julesSessionId: { in: uniqueIds } },
      select: { julesSessionId: true, userId: true },
    }),
    prisma.session.findMany({
      where: { julesSessionId: { in: uniqueIds } },
      select: {
        julesSessionId: true,
        workflowRun: {
          select: { workflow: { select: { userId: true, teamId: true } } },
        },
      },
    }),
    prisma.teamMember.findMany({
      where: { userId },
      select: { teamId: true },
    }),
  ]);

  const userTeamIds = new Set(memberships.map((membership) => membership.teamId));
  const teamCache = new Map<string, Set<string>>();

  async function teamIdsFor(ownerId: string): Promise<Set<string>> {
    const cached = teamCache.get(ownerId);
    if (cached) return cached;
    const rows = await prisma.teamMember.findMany({
      where: { userId: ownerId },
      select: { teamId: true },
    });
    const teamIds = new Set(rows.map((row) => row.teamId));
    teamCache.set(ownerId, teamIds);
    return teamIds;
  }

  const snapshotsByCard = new Map<string, SnapshotOwnershipRow[]>();
  for (const snapshot of snapshots) {
    const rows = snapshotsByCard.get(snapshot.julesSessionId) ?? [];
    rows.push(snapshot);
    snapshotsByCard.set(snapshot.julesSessionId, rows);
  }

  const sessionsByCard = new Map<string, SessionOwnershipRow[]>();
  for (const session of sessions) {
    const rows = sessionsByCard.get(session.julesSessionId) ?? [];
    rows.push(session);
    sessionsByCard.set(session.julesSessionId, rows);
  }

  const allowedIds: string[] = [];
  const deniedIds: string[] = [];

  for (const cardId of uniqueIds) {
    let denied = false;

    for (const snapshot of snapshotsByCard.get(cardId) ?? []) {
      if (snapshot.userId && snapshot.userId !== userId) {
        const ownerTeams = await teamIdsFor(snapshot.userId);
        const shared = [...ownerTeams].some((teamId) => userTeamIds.has(teamId));
        if (!shared) denied = true;
      }
    }

    if (!denied) {
      for (const session of sessionsByCard.get(cardId) ?? []) {
        const workflow = session.workflowRun?.workflow;
        if (!workflow || (!workflow.userId && !workflow.teamId)) continue;
        if (workflow.userId === userId) continue;
        if (workflow.teamId && userTeamIds.has(workflow.teamId)) continue;
        denied = true;
      }
    }

    if (denied) deniedIds.push(cardId);
    else allowedIds.push(cardId);
  }

  return { allowedIds, deniedIds };
}

/** Fans a message out to Jules sessions over the server-side client. */
export async function sendBulkMessages(input: {
  client: BulkMessageJulesClient;
  cardIds: string[];
  body: string;
}): Promise<BulkMessageSummary> {
  const message = input.body.trim();
  if (!message) throw new Error("Message body is required");
  if (message.length > BULK_MESSAGE_MAX_LENGTH) {
    throw new Error(`Message body must be ${BULK_MESSAGE_MAX_LENGTH} characters or fewer`);
  }

  const uniqueIds = [...new Set(input.cardIds.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) throw new Error("At least one card id is required");
  if (uniqueIds.length > BULK_MESSAGE_MAX_CARDS) {
    throw new Error(`At most ${BULK_MESSAGE_MAX_CARDS} cards can be messaged at once`);
  }

  const settled = await Promise.allSettled(
    uniqueIds.map((cardId) => input.client.sendMessage(`sessions/${cardId}`, message)),
  );

  const results: BulkMessageCardResult[] = settled.map((outcome, index) => {
    const cardId = uniqueIds[index];
    if (outcome.status === "fulfilled") return { cardId, ok: true };
    return { cardId, ok: false, error: messageForSendError(outcome.reason) };
  });

  return {
    results,
    successCount: results.filter((result) => result.ok).length,
    failureCount: results.filter((result) => !result.ok).length,
  };
}

/** Payload for the single bulk_reply OperatorEvent written per bulk send. */
export function buildBulkReplyPayload(input: {
  cardIds: string[];
  body: string;
  summary: BulkMessageSummary;
}): Record<string, unknown> {
  return {
    cardIds: input.cardIds,
    sessionCount: input.cardIds.length,
    messageLength: input.body.trim().length,
    successCount: input.summary.successCount,
    failureCount: input.summary.failureCount,
    failures: input.summary.results
      .filter((result) => !result.ok)
      .map((result) => ({ cardId: result.cardId, error: result.error ?? "Failed" })),
  };
}
